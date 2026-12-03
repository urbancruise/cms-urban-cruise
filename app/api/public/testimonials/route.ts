import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { requireApiKey, withCors } from "@/lib/public-auth";
import { rateLimit } from "@/lib/rate-limit";

export async function OPTIONS() {
  return withCors(new NextResponse(null, { status: 204 }));
}

export async function GET(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60_000, max: 300 });
    if (!rl.ok) return withCors(rl.response!);

    const auth = await requireApiKey(request);
    if (!auth.ok) {
      return withCors(NextResponse.json({ error: auth.error }, { status: 401 }));
    }

    const citySlug = (request.nextUrl.searchParams.get("city") || "")
      .trim()
      .toLowerCase();
    if (!citySlug) {
      return withCors(
        NextResponse.json(
          { error: "Query param 'city' is required" },
          { status: 400 }
        )
      );
    }

    const [cityRows] = (await pool.query(
      `SELECT id, name
       FROM cities
       WHERE LOWER(REPLACE(name, ' ', '-')) = ? AND is_active = 1
       LIMIT 1`,
      [citySlug]
    )) as [Array<{ id: number; name: string }>, unknown];
    const city = cityRows[0];
    if (!city) {
      return withCors(
        NextResponse.json(
          { error: `City '${citySlug}' not found or inactive` },
          { status: 404 }
        )
      );
    }

    const [rows] = (await pool.query(
      `SELECT content, updated_at
       FROM website_testimonials_content
       WHERE city_id = ? AND status = 'published'
       LIMIT 1`,
      [city.id]
    )) as [Array<{ content: unknown; updated_at: string }>, unknown];
    const record = rows[0];
    if (!record) {
      return withCors(
        NextResponse.json(
          {
            error: `Published Testimonials content not found for '${citySlug}'`,
          },
          { status: 404 }
        )
      );
    }

    return withCors(
      NextResponse.json(
        {
          city: { slug: citySlug, name: city.name },
          content:
            typeof record.content === "string"
              ? JSON.parse(record.content)
              : record.content,
          updatedAt: record.updated_at,
        },
        { headers: { "Cache-Control": "no-store" } }
      )
    );
  } catch (error) {
    console.error("[public/testimonials] error:", error);
    return withCors(
      NextResponse.json({ error: "Internal server error" }, { status: 500 })
    );
  }
}
