import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import pool from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { rateLimit } from "@/lib/rate-limit";
import { revalidateWebsite } from "@/lib/revalidate";
import { requireWebsiteCityAccess } from "@/lib/website-city-access";
import { WEBSITE_PAGE_PERMISSIONS } from "@/lib/website-page-permissions";
import { OfferPopupColorsSchema } from "@/lib/offer-popup-colors";
import { OfferPopupLayoutSchema } from "@/lib/offer-popup-layout";
import { OfferPopupTypographySchema } from "@/lib/offer-popup-typography";
import {
  sanitizeWebsiteBlogHtml,
  websiteBlogPlainTextLength,
} from "@/lib/website-blog-html";

interface OfferPopupRow extends RowDataPacket {
  content: unknown;
  status: "draft" | "published";
  updated_at: string;
}

interface CityRow extends RowDataPacket {
  id: number;
  name: string;
}

const OfferImageUrlSchema = z
  .string()
  .url()
  .max(2048)
  .refine(
    (value) => value.startsWith("https://res.cloudinary.com/"),
    "Offer images must be hosted on Cloudinary"
  );

const OfferLeftPanelSchema = z.object({
  logoUrl: OfferImageUrlSchema.nullable(),
  logoPublicId: z.string().trim().min(1).max(255).nullable(),
  backgroundImageUrl: OfferImageUrlSchema.nullable(),
  backgroundImagePublicId: z.string().trim().min(1).max(255).nullable(),
  vehicleImageUrl: OfferImageUrlSchema.nullable(),
  vehicleImagePublicId: z.string().trim().min(1).max(255).nullable(),
  vehicleTitle: z.string().trim().min(1).max(100),
  offerLabel: z.string().trim().min(1).max(100),
  tagline: z.string().trim().min(1).max(150),
  benefits: z.array(z.string().trim().min(1).max(80)).length(4),
});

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
  leftPanel: OfferLeftPanelSchema.optional(),
  leftImageUrl: OfferImageUrlSchema.nullable().optional(),
  leftImagePublicId: z.string().trim().min(1).max(255).nullable().optional(),
  colors: OfferPopupColorsSchema.optional(),
  layout: OfferPopupLayoutSchema.optional(),
  typography: OfferPopupTypographySchema.optional(),
});

const OfferPopupUpdateSchema = z.object({
  cityId: z.number().int().positive(),
  content: OfferPopupContentSchema,
  status: z.enum(["draft", "published"]),
});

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
  console.error("[admin/website/offer-popup]", error);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

export async function GET(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60_000, max: 120 });
    if (!rl.ok) return rl.response!;

    const cityId = Number(request.nextUrl.searchParams.get("city_id"));
    if (!Number.isInteger(cityId) || cityId <= 0) {
      return NextResponse.json(
        { error: "A valid city_id is required" },
        { status: 400 }
      );
    }

    await requireWebsiteCityAccess(
      request,
      cityId,
      WEBSITE_PAGE_PERMISSIONS.offerPopup
    );

    const [cityRows] = await pool.query<CityRow[]>(
      "SELECT id, name FROM cities WHERE id = ? AND is_active = 1 LIMIT 1",
      [cityId]
    );
    if (cityRows.length === 0) {
      return NextResponse.json(
        { error: "City not found or inactive" },
        { status: 404 }
      );
    }

    const [rows] = await pool.query<OfferPopupRow[]>(
      `SELECT content, status, updated_at
       FROM website_offer_popups
       WHERE city_id = ?
       LIMIT 1`,
      [cityId]
    );
    const record = rows[0];

    return NextResponse.json({
      offerPopup: record
        ? {
            content:
              typeof record.content === "string"
                ? JSON.parse(record.content)
                : record.content,
            status: record.status,
            updated_at: record.updated_at,
          }
        : null,
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60_000, max: 60 });
    if (!rl.ok) return rl.response!;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Request body must be valid JSON" },
        { status: 400 }
      );
    }

    const parsed = OfferPopupUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid offer details" },
        { status: 400 }
      );
    }

    const user = await requireWebsiteCityAccess(
      request,
      parsed.data.cityId,
      WEBSITE_PAGE_PERMISSIONS.offerPopup
    );

    const [cityRows] = await pool.query<CityRow[]>(
      "SELECT id, name FROM cities WHERE id = ? AND is_active = 1 LIMIT 1",
      [parsed.data.cityId]
    );
    const city = cityRows[0];
    if (!city) {
      return NextResponse.json(
        { error: "City not found or inactive" },
        { status: 404 }
      );
    }

    await pool.query(
      `INSERT INTO website_offer_popups (city_id, content, status, updated_by)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         content = VALUES(content),
         status = VALUES(status),
         updated_by = VALUES(updated_by)`,
      [
        parsed.data.cityId,
        JSON.stringify({
          ...parsed.data.content,
          description: sanitizeWebsiteBlogHtml(
            parsed.data.content.description
          ),
        }),
        parsed.data.status,
        user.userId,
      ]
    );

    const citySlug = city.name.trim().toLowerCase().replace(/\s+/g, "-");
    await revalidateWebsite({ tags: [`offer-popup:${citySlug}`] });
    await logActivity({
      actor: {
        userId: user.userId,
        userName: user.username || `User #${user.userId}`,
      },
      action: "update",
      entityType: "profile",
      entityId: city.id,
      entityName: `Offer Popup (${city.name})`,
      changes: {
        cityId: city.id,
        offerAmount: parsed.data.content.offerAmount,
        status: parsed.data.status,
      },
      request,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return jsonError(error);
  }
}
