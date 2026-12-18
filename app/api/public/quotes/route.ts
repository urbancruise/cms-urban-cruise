import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getQuoteCityFromPageUrl, QuoteContactSchema } from "@/lib/quotes";
import { requireApiKeyOrWebsiteOrigin, withCors } from "@/lib/public-auth";
import { rateLimit } from "@/lib/rate-limit";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

const corsMethods = "POST, OPTIONS";

interface CityRow extends RowDataPacket {
  name: string;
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

    const parsed = QuoteContactSchema.safeParse(body);
    if (!parsed.success) {
      return withCors(
        NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid quote contact" },
          { status: 400 }
        ),
        corsMethods,
        undefined,
        request
      );
    }

    const quoteToken = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(quoteToken).digest("hex");
    const pageUrl = parsed.data.page_url || request.headers.get("referer") || "";
    let city = parsed.data.city || null;
    if (pageUrl) {
      const [cityRows] = await pool.query<CityRow[]>(
        "SELECT name FROM cities WHERE is_active = 1"
      );
      const pageCity = getQuoteCityFromPageUrl(
        pageUrl,
        cityRows.map((row) => row.name)
      );
      if (!pageCity && !city) {
        return withCors(
          NextResponse.json(
            { error: "Could not determine an active city from the quote page URL" },
            { status: 400 }
          ),
          corsMethods,
          undefined,
          request
        );
      }
      city = pageCity || city;
    }
    const connection = await pool.getConnection();
    let insertId: number;
    try {
      await connection.beginTransaction();
      const [result] = await connection.query<ResultSetHeader>(
        `INSERT INTO quote_requests (full_name, phone_number, city, quote_token_hash)
         VALUES (?, ?, ?, ?)`,
        [parsed.data.full_name, parsed.data.phone_number, city, tokenHash]
      );
      insertId = result.insertId;
      await connection.query(
        `INSERT INTO quote_request_events
           (quote_id, event_type, full_name, phone_number)
         VALUES (?, 'verified', ?, ?)`,
        [insertId, parsed.data.full_name, parsed.data.phone_number]
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    return withCors(
      NextResponse.json(
        {
          success: true,
          quote_id: insertId,
          quote_token: quoteToken,
          status: "draft",
          message: "Contact details saved. Submit the trip details to complete the quote.",
        },
        { status: 201 }
      ),
      corsMethods,
      undefined,
      request
    );
  } catch (error) {
    console.error("[public/quotes] create error:", error);
    return withCors(
      NextResponse.json({ error: "Internal server error" }, { status: 500 }),
      corsMethods,
      undefined,
      request
    );
  }
}
