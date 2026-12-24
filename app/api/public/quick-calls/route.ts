import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import pool from "@/lib/db";
import { getQuoteCityFromPageUrl } from "@/lib/quotes";
import { QuickCallSubmissionSchema } from "@/lib/quick-calls";
import { requireApiKeyOrWebsiteOrigin, withCors } from "@/lib/public-auth";
import { rateLimit } from "@/lib/rate-limit";

const corsMethods = "POST, OPTIONS";
const couponCodeAttempts = 5;

interface CityRow extends RowDataPacket {
  name: string;
}

function generateCouponCode(couponAmount?: number): string {
  const amountSuffix = couponAmount === undefined ? "" : `-${couponAmount}`;
  return `UC-${randomBytes(6).toString("hex").toUpperCase()}${amountSuffix}`;
}

function isDuplicateEntryError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ER_DUP_ENTRY"
  );
}

export async function OPTIONS(request: NextRequest) {
  return withCors(
    new NextResponse(null, { status: 204 }),
    corsMethods,
    "x-api-key, authorization, content-type",
    request
  );
}

export async function POST(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60_000, max: 20 });
    if (!rl.ok) {
      return withCors(rl.response!, corsMethods, undefined, request);
    }

    const auth = await requireApiKeyOrWebsiteOrigin(request);
    if (!auth.ok) {
      return withCors(
        NextResponse.json({ error: auth.error }, { status: 401 }),
        corsMethods,
        undefined,
        request
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return withCors(
        NextResponse.json({ error: "Invalid JSON body" }, { status: 400 }),
        corsMethods,
        undefined,
        request
      );
    }

    const parsed = QuickCallSubmissionSchema.safeParse(body);
    if (!parsed.success) {
      return withCors(
        NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid quick call details" },
          { status: 400 }
        ),
        corsMethods,
        undefined,
        request
      );
    }

    const pageUrl = parsed.data.page_url || request.headers.get("referer") || "";
    let city = parsed.data.city || null;
    if (pageUrl) {
      const [cityRows] = await pool.query<CityRow[]>(
        "SELECT name FROM cities WHERE is_active = 1"
      );
      city =
        getQuoteCityFromPageUrl(
          pageUrl,
          cityRows.map((row) => row.name)
        ) || city;
    }

    let createdRequest: { id: number; couponCode: string } | null = null;
    for (let attempt = 0; attempt < couponCodeAttempts; attempt += 1) {
      const couponCode = generateCouponCode(parsed.data.coupon_amount);
      try {
        const [result] = await pool.query<ResultSetHeader>(
          `INSERT INTO quick_call_requests
           (name, phone_number, city, coupon_code) VALUES (?, ?, ?, ?)`,
          [parsed.data.name, parsed.data.phone_number, city, couponCode]
        );
        createdRequest = { id: result.insertId, couponCode };
        break;
      } catch (error) {
        if (!isDuplicateEntryError(error) || attempt === couponCodeAttempts - 1) {
          throw error;
        }
      }
    }

    if (!createdRequest) {
      throw new Error("Could not generate a unique coupon code");
    }

    return withCors(
      NextResponse.json(
        {
          success: true,
          quick_call_id: createdRequest.id,
          coupon_code: createdRequest.couponCode,
        },
        { status: 201 }
      ),
      corsMethods,
      undefined,
      request
    );
  } catch (error) {
    console.error("[public/quick-calls] create error:", error);
    return withCors(
      NextResponse.json({ error: "Internal server error" }, { status: 500 }),
      corsMethods,
      undefined,
      request
    );
  }
}
