import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { rateLimit } from "@/lib/rate-limit";
import { revalidateWebsite } from "@/lib/revalidate";
import { requireWebsiteCityAccess } from "@/lib/website-city-access";
import { WEBSITE_PAGE_PERMISSIONS } from "@/lib/website-page-permissions";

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
  console.error("[admin/website/careers]", error);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

function cityCareersPath(cityName: string) {
  const slug = cityName.trim().toLowerCase().replace(/\s+/g, "-");
  return slug === "global"
    ? "/careers-at-urban-cruise"
    : `/${slug}/careers-at-urban-cruise`;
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
      WEBSITE_PAGE_PERMISSIONS.careers
    );

    const [rows] = (await pool.query(
      `SELECT content, status, updated_at
       FROM website_careers_content
       WHERE city_id = ?
       LIMIT 1`,
      [cityId]
    )) as [
      Array<{ content: unknown; status: string; updated_at: string }>,
      unknown,
    ];
    const record = rows[0];

    return NextResponse.json({
      careers: record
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

    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Request body must be valid JSON" },
        { status: 400 }
      );
    }
    const cityId = Number(body.cityId);
    const content = body.content;
    const status = body.status;

    if (!Number.isInteger(cityId) || cityId <= 0) {
      return NextResponse.json(
        { error: "A valid cityId is required" },
        { status: 400 }
      );
    }
    const user = await requireWebsiteCityAccess(
      request,
      cityId,
      WEBSITE_PAGE_PERMISSIONS.careers
    );
    if (!content || typeof content !== "object" || Array.isArray(content)) {
      return NextResponse.json(
        { error: "content must be a JSON object" },
        { status: 400 }
      );
    }
    if (status !== "draft" && status !== "published" && status !== "archived") {
      return NextResponse.json(
        { error: "status must be draft, published, or archived" },
        { status: 400 }
      );
    }

    const [cityRows] = (await pool.query(
      "SELECT name FROM cities WHERE id = ? AND is_active = 1 LIMIT 1",
      [cityId]
    )) as [Array<{ name: string }>, unknown];
    const city = cityRows[0];
    if (!city) {
      return NextResponse.json(
        { error: "City not found or inactive" },
        { status: 404 }
      );
    }

    await pool.query(
      `INSERT INTO website_careers_content (city_id, content, status, updated_by)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         content = VALUES(content),
         status = VALUES(status),
         updated_by = VALUES(updated_by)`,
      [cityId, JSON.stringify(content), status, user.userId]
    );

    const citySlug = city.name.trim().toLowerCase().replace(/\s+/g, "-");
    await revalidateWebsite({
      tags: ["careers", `careers:${citySlug}`],
      paths: [cityCareersPath(city.name)],
    });
    await logActivity({
      actor: {
        userId: user.userId,
        userName: user.username || `User #${user.userId}`,
      },
      action: "update",
      entityType: "profile",
      entityId: cityId,
      entityName: `careers:${citySlug}`,
      changes: { cityId, status },
      request,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return jsonError(error);
  }
}
