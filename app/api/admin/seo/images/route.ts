import { getHttpErrorDetails } from "@/lib/error-message";
import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import jwt from "jsonwebtoken";
import pool from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { revalidateWebsite } from "@/lib/revalidate";

interface PermissionRow extends RowDataPacket {
  permissions: string | string[] | null;
}

interface SeoImageRow extends RowDataPacket {
  id: number;
  city_id: number | null;
  page_path: string;
  image_url: string;
  public_id: string | null;
  alt_text: string | null;
  title_text: string | null;
  caption: string | null;
  has_alt: number | boolean;
  updated_at: string | Date;
}

interface CountRow extends RowDataPacket {
  total: number | string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function requireAuth(request: NextRequest) {
  const token = request.cookies.get("token")?.value;
  if (!token) throw { status: 401, message: "Not authenticated" };
  return jwt.verify(token, process.env.JWT_SECRET || "fallback_secret") as {
    userId: number;
    role: string;
    roles?: string[];
  };
}

async function requireSeoAccess(request: NextRequest) {
  const decoded = await requireAuth(request);
  const isAdmin =
    decoded.role === "admin" ||
    (Array.isArray(decoded.roles) && decoded.roles.includes("admin"));
  if (isAdmin) return decoded;

  const [rows] = await pool.query<PermissionRow[]>(
    `SELECT r.permissions FROM user_roles ur
     JOIN roles r ON r.id = ur.role_id
     WHERE ur.user_id = ? AND r.is_active = 1`,
    [decoded.userId]
  );

  const set = new Set<string>();
  rows.forEach((r) => {
    let perms: string[] = [];
    try {
      const parsed: unknown =
        typeof r.permissions === "string"
          ? JSON.parse(r.permissions)
          : r.permissions;
      perms = Array.isArray(parsed)
        ? parsed.filter((permission): permission is string => typeof permission === "string")
        : [];
    } catch {}
    perms.forEach((p) => set.add(p));
  });

  if (![...set].some((p) => p.startsWith("seo."))) {
    throw { status: 403, message: "Access denied." };
  }
  return decoded;
}

export async function GET(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 120 });
    if (!rl.ok) return rl.response!;

    await requireSeoAccess(request);

    const { searchParams } = new URL(request.url);
    const filter = searchParams.get("filter");
    const pagePath = searchParams.get("page_path");
    const cityId = searchParams.get("city_id");
    const limit = Math.min(Number(searchParams.get("limit")) || 100, 500);
    const offset = Math.max(Number(searchParams.get("offset")) || 0, 0);

    const where: string[] = ["1=1"];
    const params: (string | number)[] = [];

    if (filter === "missing_alt") where.push("has_alt = 0");
    if (pagePath) {
      where.push("page_path = ?");
      params.push(pagePath);
    }
    if (cityId) {
      where.push("city_id = ?");
      params.push(Number(cityId));
    }

    const whereClause = where.join(" AND ");

    const [rows] = await pool.query<SeoImageRow[]>(
      `SELECT * FROM seo_images
       WHERE ${whereClause}
       ORDER BY updated_at DESC
       LIMIT ${limit} OFFSET ${offset}`,
      params
    );

    const [countRows] = await pool.query<CountRow[]>(
      `SELECT COUNT(*) AS total FROM seo_images WHERE ${whereClause}`,
      params
    );

    return NextResponse.json({
      images: rows,
      total: Number(countRows[0]?.total) || 0,
    });
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError) {
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 60 });
    if (!rl.ok) return rl.response!;

    await requireSeoAccess(request);
    const body: unknown = await request.json();

    if (!isRecord(body)) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const { city_id, page_path, image_url, public_id, alt_text } = body;

    if (
      typeof page_path !== "string" ||
      !page_path.startsWith("/") ||
      typeof image_url !== "string" ||
      !image_url.trim()
    ) {
      return NextResponse.json(
        { error: "page_path and image_url required" },
        { status: 400 }
      );
    }
    let imageUrl: URL;
    try {
      imageUrl = new URL(image_url);
    } catch {
      return NextResponse.json(
        { error: "image_url must be an absolute HTTP or HTTPS URL" },
        { status: 400 }
      );
    }
    if (!["http:", "https:"].includes(imageUrl.protocol)) {
      return NextResponse.json(
        { error: "image_url must use HTTP or HTTPS" },
        { status: 400 }
      );
    }
    const safeAltText = typeof alt_text === "string" ? alt_text.trim() : "";
    const cityId =
      typeof city_id === "number" && Number.isSafeInteger(city_id) && city_id > 0
        ? city_id
        : null;
    const publicId =
      typeof public_id === "string" && public_id.trim() ? public_id.trim() : null;

    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO seo_images
       (city_id, page_path, image_url, public_id, alt_text, has_alt)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        cityId,
        page_path.trim(),
        imageUrl.toString(),
        publicId,
        safeAltText || null,
        safeAltText ? 1 : 0,
      ]
    );

    await revalidateWebsite({});

    return NextResponse.json(
      { success: true, id: result.insertId },
      { status: 201 }
    );
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError) {
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60_000, max: 30 });
    if (!rl.ok) return rl.response!;
    await requireSeoAccess(request);
    const body: unknown = await request.json();
    const id = Number(isRecord(body) ? body.id : undefined);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return NextResponse.json({ error: "A valid image id is required." }, { status: 400 });
    }

    const [result] = await pool.query<ResultSetHeader>("DELETE FROM seo_images WHERE id = ?", [id]);
    if (result.affectedRows === 0) {
      return NextResponse.json({ error: "Image not found." }, { status: 404 });
    }
    await revalidateWebsite({});

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError) {
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    }
    console.error("[seo/images DELETE]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 60 });
    if (!rl.ok) return rl.response!;

    await requireSeoAccess(request);
    const body: unknown = await request.json();
    if (!isRecord(body)) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    const { id, alt_text, title_text, caption } = body;

    const imageId = Number(id);
    if (!Number.isSafeInteger(imageId) || imageId <= 0) {
      return NextResponse.json({ error: "A valid image id is required." }, { status: 400 });
    }

    const safeAltText =
      typeof alt_text === "string" && alt_text.trim() ? alt_text.trim() : null;
    const safeTitleText =
      typeof title_text === "string" && title_text.trim() ? title_text.trim() : null;
    const safeCaption =
      typeof caption === "string" && caption.trim() ? caption.trim() : null;
    const hasAlt = safeAltText ? 1 : 0;

    await pool.query(
      `UPDATE seo_images
       SET alt_text = ?, title_text = ?, caption = ?, has_alt = ?
       WHERE id = ?`,
      [safeAltText, safeTitleText, safeCaption, hasAlt, imageId]
    );

    await revalidateWebsite({});

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError) {
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
