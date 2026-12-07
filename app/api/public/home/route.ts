// cms-urban-cruise/app/api/public/home/route.ts
import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import pool from "@/lib/db";
import { requireApiKey, withCors } from "@/lib/public-auth";
import { rateLimit } from "@/lib/rate-limit";
import { isJsonObject, type JsonValue } from "@/lib/json";

interface CityRow extends RowDataPacket {
  id: number;
  name: string;
  state: string | null;
  code: string | null;
}

interface HomeContentRow extends RowDataPacket {
  section_key: string;
  content: string | JsonValue;
  updated_at: string | Date;
}

type HomeSection = Record<string, JsonValue | Date | undefined> & {
  __updated_at?: string | Date;
};

export async function OPTIONS() {
  return withCors(new NextResponse(null, { status: 204 }));
}

function normalizeSectionKey(raw: string): string {
  const clean = raw.trim().toLowerCase().replace(/[-_\s]+/g, "");

  const aliases: Record<string, string> = {
    hero: "hero",
    quickcall: "quickcall",
    getaquickcall: "quickcall",
    about: "about",
    aboutus: "about",
    howitworks: "howitworks",
    howitwork: "howitworks",
    vehiclebudget: "vehiclebudget",
    vehiclesbudget: "vehiclebudget",
    vehicleforeverybudget: "vehiclebudget",
    groupsize: "groupsize",
    vehiclesgroupsize: "groupsize",
    vehicleforeverygroupsize: "groupsize",
    occasion: "occasion",
    vehicleforeveryoccasion: "occasion",
    whychoose: "whychoose",
    whychooseurbancruise: "whychoose",
    testimonials: "testimonials",
    faq: "faq",
    faqs: "faq",
    servicelocations: "servicelocations",
    vehiclerentalserviceinindia: "servicelocations",
    partners: "partners",
    ourtrustedpartners: "partners",
    downloadapp: "downloadapp",
  };

  return aliases[clean] || clean;
}

export async function GET(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60_000, max: 300 });
    if (!rl.ok) return withCors(rl.response!);

    const auth = await requireApiKey(request);
    if (!auth.ok) {
      return withCors(
        NextResponse.json({ error: auth.error }, { status: 401 })
      );
    }

    const { searchParams } = new URL(request.url);
    const citySlug = (searchParams.get("city") || "").trim().toLowerCase();

    if (!citySlug) {
      return withCors(
        NextResponse.json(
          { error: "Query param 'city' is required" },
          { status: 400 }
        )
      );
    }

    const [cityRows] = await pool.query<CityRow[]>(
      `SELECT id, name, state, country, code
       FROM cities
       WHERE LOWER(name) = ? AND is_active = 1
       LIMIT 1`,
      [citySlug]
    );

    const city = cityRows[0];
    if (!city) {
      return withCors(
        NextResponse.json(
          { error: `City '${citySlug}' not found or inactive` },
          { status: 404 }
        )
      );
    }

    const [rows] = await pool.query<HomeContentRow[]>(
      `SELECT section_key, content, updated_at
       FROM site_home_content
       WHERE city_id = ? AND status = 'published'`,
      [city.id]
    );

    const sections: Record<string, HomeSection> = {};
    let latestUpdate = new Date(0);

    for (const row of rows) {
      const canonicalKey = normalizeSectionKey(row.section_key);

      const parsedContent: unknown =
        typeof row.content === "string"
          ? JSON.parse(row.content)
          : row.content;
      const content = isJsonObject(parsedContent) ? parsedContent : {};

      const existing = sections[canonicalKey];
      const existingUpdatedAt = existing?.__updated_at;
      if (
        existingUpdatedAt &&
        new Date(row.updated_at) <= new Date(existingUpdatedAt)
      ) {
        continue;
      }

      sections[canonicalKey] = {
        ...content,
        __updated_at: row.updated_at,
      };

      const rowDate = new Date(row.updated_at);
      if (rowDate > latestUpdate) latestUpdate = rowDate;
    }

    for (const key of Object.keys(sections)) {
      delete sections[key].__updated_at;
    }

    return withCors(
      NextResponse.json(
        {
          city: {
            slug: citySlug,
            name: city.name,
            state: city.state,
            code: city.code,
          },
          sections,
          updatedAt: latestUpdate.toISOString(),
        },
        {
          headers: { "Cache-Control": "no-store" },
        }
      )
    );
  } catch (err: unknown) {
    console.error("[public/home] error:", err);
    return withCors(
      NextResponse.json(
        { error: "Internal server error" },
        { status: 500 }
      )
    );
  }
}