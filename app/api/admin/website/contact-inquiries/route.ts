import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import pool from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { requireWebsiteCityAccess } from "@/lib/website-city-access";
import { WEBSITE_CONTACT_INQUIRIES_PERMISSION } from "@/lib/website-page-permissions";

interface ContactInquiryRow extends RowDataPacket {
  id: number;
  city_id: number;
  city_name: string;
  name: string;
  phone_number: string;
  email: string;
  location: string;
  source: string;
  message: string;
  created_at: string;
}

interface CityRow extends RowDataPacket {
  id: number;
  name: string;
}

function jsonError(error: unknown) {
  if (
    error &&
    typeof error === "object" &&
    "status" in error &&
    "message" in error
  ) {
    const status = Number(error.status);
    if (Number.isInteger(status) && status >= 400 && status < 600) {
      return NextResponse.json({ error: String(error.message) }, { status });
    }
  }
  console.error("[admin/website/contact-inquiries]", error);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

export async function GET(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60_000, max: 120 });
    if (!rl.ok) return rl.response!;

    const { searchParams } = new URL(request.url);
    const cityId = Number(searchParams.get("city_id"));
    const limit = searchParams.has("limit")
      ? Number(searchParams.get("limit"))
      : 20;
    const offset = searchParams.has("offset")
      ? Number(searchParams.get("offset"))
      : 0;
    const search = (searchParams.get("search") || "").trim();

    if (
      !Number.isInteger(cityId) ||
      cityId <= 0 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 50 ||
      !Number.isSafeInteger(offset) ||
      offset < 0
    ) {
      return NextResponse.json(
        {
          error:
            "A valid city_id, limit from 1-50, and non-negative offset are required",
        },
        { status: 400 }
      );
    }
    if (search.length > 120) {
      return NextResponse.json(
        { error: "search must be at most 120 characters" },
        { status: 400 }
      );
    }

    await requireWebsiteCityAccess(
      request,
      cityId,
      WEBSITE_CONTACT_INQUIRIES_PERMISSION
    );

    const [cityRows] = await pool.query<CityRow[]>(
      "SELECT id, name FROM cities WHERE id = ? AND is_active = 1 LIMIT 1",
      [cityId]
    );
    const city = cityRows[0];
    if (!city) {
      return NextResponse.json(
        { error: "City not found or inactive" },
        { status: 404 }
      );
    }

    const conditions = ["i.city_id = ?"];
    const values: Array<string | number> = [cityId];
    if (search) {
      conditions.push(
        "(i.name LIKE ? OR i.phone_number LIKE ? OR i.email LIKE ? OR i.location LIKE ? OR i.source LIKE ? OR i.message LIKE ?)"
      );
      const term = `%${search}%`;
      values.push(term, term, term, term, term, term);
    }
    const where = `WHERE ${conditions.join(" AND ")}`;
    const [inquiries] = await pool.query<ContactInquiryRow[]>(
      `SELECT i.id, i.city_id, c.name AS city_name, i.name, i.phone_number,
              i.email, i.location, i.source, i.message, i.created_at
       FROM website_contact_inquiries i
       JOIN cities c ON c.id = i.city_id
       ${where}
       ORDER BY i.created_at DESC, i.id DESC
       LIMIT ? OFFSET ?`,
      [...values, limit, offset]
    );
    const [countRows] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total
       FROM website_contact_inquiries i
       ${where}`,
      values
    );

    return NextResponse.json({
      inquiries,
      total: Number(countRows[0]?.total || 0),
      city,
      limit,
      offset,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}
