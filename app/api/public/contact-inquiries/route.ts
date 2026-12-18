import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import pool from "@/lib/db";
import {
  ContactInquirySubmissionSchema,
  getContactInquiryPageCity,
} from "@/lib/contact-inquiries";
import { requireApiKeyOrWebsiteOrigin, withCors } from "@/lib/public-auth";
import { rateLimit } from "@/lib/rate-limit";

const corsMethods = "POST, OPTIONS";

interface CityRow extends RowDataPacket {
  id: number;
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
    if (!rl.ok) return withCors(rl.response!, corsMethods, undefined, request);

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

    const parsed = ContactInquirySubmissionSchema.safeParse(body);
    if (!parsed.success) {
      return withCors(
        NextResponse.json(
          {
            error:
              parsed.error.issues[0]?.message ||
              "Invalid contact inquiry details",
          },
          { status: 400 }
        ),
        corsMethods,
        undefined,
        request
      );
    }

    const [cityRows] = await pool.query<CityRow[]>(
      "SELECT id, name FROM cities WHERE is_active = 1"
    );
    const cityName = getContactInquiryPageCity(
      parsed.data.page_path,
      cityRows.map((city) => city.name)
    );
    const city = cityRows.find((candidate) => candidate.name === cityName);
    if (!city) {
      return withCors(
        NextResponse.json(
          {
            error:
              "The contact form page is not associated with an active CMS city.",
          },
          { status: 400 }
        ),
        corsMethods,
        undefined,
        request
      );
    }

    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO website_contact_inquiries
         (city_id, name, phone_number, email, location, source, message, page_path)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        city.id,
        parsed.data.name,
        parsed.data.phone,
        parsed.data.email,
        parsed.data.location,
        parsed.data.source,
        parsed.data.message,
        parsed.data.page_path,
      ]
    );

    return withCors(
      NextResponse.json(
        { success: true, inquiry_id: result.insertId },
        { status: 201 }
      ),
      corsMethods,
      undefined,
      request
    );
  } catch (error) {
    console.error("[public/contact-inquiries] create error:", error);
    return withCors(
      NextResponse.json({ error: "Internal server error" }, { status: 500 }),
      corsMethods,
      undefined,
      request
    );
  }
}
