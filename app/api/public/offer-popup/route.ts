import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import pool from "@/lib/db";
import { requireApiKeyOrWebsiteOrigin, withCors } from "@/lib/public-auth";
import { rateLimit } from "@/lib/rate-limit";
import { OfferPopupColorsSchema } from "@/lib/offer-popup-colors";
import { OfferPopupLayoutSchema } from "@/lib/offer-popup-layout";
import { OfferPopupTypographySchema } from "@/lib/offer-popup-typography";
import {
  sanitizeWebsiteBlogHtml,
  websiteBlogPlainTextLength,
} from "@/lib/website-blog-html";

interface CityRow extends RowDataPacket {
  id: number;
  name: string;
}

interface OfferPopupRow extends RowDataPacket {
  content: unknown;
  updated_at: string;
}

const OfferImageUrlSchema = z
  .string()
  .url()
  .max(2048)
  .refine((value) => value.startsWith("https://res.cloudinary.com/"));

const OfferPopupContentSchema = z.object({
  headline: z.string().trim().min(1).max(255),
  offerAmount: z.string().trim().min(1).max(100),
  description: z
    .string()
    .trim()
    .min(1)
    .max(5000)
    .refine(
      (description) => websiteBlogPlainTextLength(description) <= 500,
      "Popup description must be 500 characters or fewer."
    ),
  leftPanel: z
    .object({
      logoUrl: OfferImageUrlSchema.nullable(),
      backgroundImageUrl: OfferImageUrlSchema.nullable(),
      vehicleImageUrl: OfferImageUrlSchema.nullable(),
      vehicleTitle: z.string().trim().min(1).max(100),
      offerLabel: z.string().trim().min(1).max(100),
      tagline: z.string().trim().min(1).max(150),
      benefits: z.array(z.string().trim().min(1).max(80)).length(4),
    })
    .optional(),
  leftImageUrl: OfferImageUrlSchema.nullable().optional(),
  colors: OfferPopupColorsSchema.optional(),
  layout: OfferPopupLayoutSchema.optional(),
  typography: OfferPopupTypographySchema.optional(),
});

export async function OPTIONS(request: NextRequest) {
  return withCors(
    new NextResponse(null, { status: 204 }),
    "GET, OPTIONS",
    undefined,
    request
  );
}

export async function GET(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60_000, max: 300 });
    if (!rl.ok) return withCors(rl.response!, "GET, OPTIONS", undefined, request);

    const auth = await requireApiKeyOrWebsiteOrigin(request);
    if (!auth.ok) {
      return withCors(
        NextResponse.json({ error: auth.error }, { status: 401 }),
        "GET, OPTIONS",
        undefined,
        request
      );
    }

    const citySlug = (request.nextUrl.searchParams.get("city") || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "-");
    if (!citySlug) {
      return withCors(
        NextResponse.json(
          { error: "Query param 'city' is required" },
          { status: 400 }
        ),
        "GET, OPTIONS",
        undefined,
        request
      );
    }

    const [cityRows] = await pool.query<CityRow[]>(
      `SELECT id, name
       FROM cities
       WHERE LOWER(REPLACE(name, ' ', '-')) = ? AND is_active = 1
       LIMIT 1`,
      [citySlug]
    );
    const city = cityRows[0];
    if (!city) {
      return withCors(
        NextResponse.json(
          { error: `City '${citySlug}' not found or inactive` },
          { status: 404 }
        ),
        "GET, OPTIONS",
        undefined,
        request
      );
    }

    let offerCity = city;
    let [rows] = await pool.query<OfferPopupRow[]>(
      `SELECT content, updated_at
       FROM website_offer_popups
       WHERE city_id = ? AND status = 'published'
       LIMIT 1`,
      [city.id]
    );

    if (rows.length === 0 && citySlug !== "global") {
      const [globalCities] = await pool.query<CityRow[]>(
        `SELECT id, name
         FROM cities
         WHERE LOWER(name) = 'global' AND is_active = 1
         LIMIT 1`
      );
      const globalCity = globalCities[0];
      if (globalCity) {
        const [globalOffers] = await pool.query<OfferPopupRow[]>(
          `SELECT content, updated_at
           FROM website_offer_popups
           WHERE city_id = ? AND status = 'published'
           LIMIT 1`,
          [globalCity.id]
        );
        if (globalOffers.length > 0) {
          rows = globalOffers;
          offerCity = globalCity;
        }
      }
    }

    const record = rows[0];
    if (!record) {
      return withCors(
        NextResponse.json(
          { error: `No published offer found for '${citySlug}' or Global` },
          { status: 404 }
        ),
        "GET, OPTIONS",
        undefined,
        request
      );
    }

    const rawContent =
      typeof record.content === "string"
        ? JSON.parse(record.content)
        : record.content;
    const content = OfferPopupContentSchema.safeParse(rawContent);
    if (!content.success) {
      console.error("[public/offer-popup] invalid saved offer content", {
        city: offerCity.name,
        issues: content.error.issues,
      });
      return withCors(
        NextResponse.json({ error: "Published offer content is invalid" }, { status: 500 }),
        "GET, OPTIONS",
        undefined,
        request
      );
    }

    return withCors(
      NextResponse.json(
        {
          city: {
            slug: citySlug,
            name: city.name,
          },
          offer: {
            ...content.data,
            description: sanitizeWebsiteBlogHtml(content.data.description),
          },
          sourceCity: offerCity.name,
          updatedAt: record.updated_at,
        },
        { headers: { "Cache-Control": "no-store" } }
      ),
      "GET, OPTIONS",
      undefined,
      request
    );
  } catch (error) {
    console.error("[public/offer-popup] error:", error);
    return withCors(
      NextResponse.json({ error: "Internal server error" }, { status: 500 }),
      "GET, OPTIONS",
      undefined,
      request
    );
  }
}
