import { getHttpErrorDetails } from "@/lib/error-message";
import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import jwt from "jsonwebtoken";
import pool from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { rateLimit } from "@/lib/rate-limit";
import { revalidateWebsite } from "@/lib/revalidate";
import { env } from "@/lib/env";

interface PermissionRow extends RowDataPacket {
  permissions: string | string[] | null;
}

interface HomeContentRow extends RowDataPacket {
  id: number;
  city_id: number;
  section_key: string;
  content: string | object | null;
  status: string;
  updated_at: string | Date;
}

interface CityNameRow extends RowDataPacket {
  name: string;
}

// ============================================
// Auth helpers
// ============================================
async function requireAuth(request: NextRequest) {
  const token = request.cookies.get("token")?.value;
  if (!token) throw { status: 401, message: "Not authenticated" };

  return jwt.verify(token, env.JWT_SECRET) as {
    userId: number;
    role: string;
    roles?: string[];
    username?: string;
  };
}

async function requireSiteContentAccess(request: NextRequest) {
  const decoded = await requireAuth(request);

  const isAdmin =
    decoded.role === "admin" ||
    (Array.isArray(decoded.roles) && decoded.roles.includes("admin"));
  if (isAdmin) return decoded;

  const [rows] = await pool.query<PermissionRow[]>(
    `SELECT r.permissions
     FROM user_roles ur
     JOIN roles r ON r.id = ur.role_id
     WHERE ur.user_id = ? AND r.is_active = 1`,
    [decoded.userId]
  );

  const permissionSet = new Set<string>();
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
    } catch {
      perms = [];
    }
    perms.forEach((p) => permissionSet.add(p));
  });

  const allowed = [
    "urbancruisewebsite.view",
    "urbancruise.home.view",
    "urbancruise.vehicles.view",
  ];

  if (!allowed.some((p) => permissionSet.has(p))) {
    throw { status: 403, message: "Access denied." };
  }

  return decoded;
}

// ============================================================
// GET all sections for a city
// ============================================================
export async function GET(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 120 });
    if (!rl.ok) return rl.response!;

    await requireSiteContentAccess(request);

    const { searchParams } = new URL(request.url);
    const cityId = Number(searchParams.get("city_id"));

    if (!cityId) {
      return NextResponse.json({ error: "city_id is required" }, { status: 400 });
    }

    const [rows] = await pool.query<HomeContentRow[]>(
      `SELECT id, city_id, section_key, content, status, updated_at
       FROM site_home_content
       WHERE city_id = ?
       ORDER BY section_key ASC`,
      [cityId]
    );

    const sections = rows.map((r) => ({
      ...r,
      content: typeof r.content === "string" ? JSON.parse(r.content) : r.content,
    }));

    return NextResponse.json({ sections });
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError) {
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    }
    console.error("[admin/site-content/home GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// ============================================================
// PUT upsert section
// ============================================================
export async function PUT(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 60 });
    if (!rl.ok) return rl.response!;

    const decoded = await requireSiteContentAccess(request);
    const body = await request.json();

    const { cityId, sectionKey, content, status } = body;

    if (!cityId || !sectionKey || content === undefined) {
      return NextResponse.json(
        { error: "cityId, sectionKey, content required" },
        { status: 400 }
      );
    }

    await pool.query(
      `INSERT INTO site_home_content
         (city_id, section_key, content, status, updated_by)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         content = VALUES(content),
         status = VALUES(status),
         updated_by = VALUES(updated_by)`,
      [cityId, sectionKey, JSON.stringify(content), status || "draft", decoded.userId]
    );

    // Fetch city slug for revalidation tag
    const [cityRows] = await pool.query<CityNameRow[]>(
      "SELECT name FROM cities WHERE id = ?",
      [cityId]
    );
    const citySlug = (cityRows[0]?.name || "").toLowerCase();

    await revalidateWebsite({
      tags: [`home:${citySlug}`],
      paths: [`/${citySlug}`],
    });

    await logActivity({
      actor: {
        userId: decoded.userId,
        userName: decoded.username || `User #${decoded.userId}`,
      },
      action: "update",
      entityType: "profile",
      entityId: cityId,
      entityName: `home:${sectionKey}`,
      changes: { cityId, sectionKey, status },
      request,
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError) {
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    }
    console.error("[admin/site-content/home PUT]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// ============================================================
// DELETE section
// ============================================================
export async function DELETE(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 30 });
    if (!rl.ok) return rl.response!;

    await requireSiteContentAccess(request);

    const { searchParams } = new URL(request.url);
    const cityId = Number(searchParams.get("city_id"));
    const sectionKey = searchParams.get("section_key");

    if (!cityId || !sectionKey) {
      return NextResponse.json(
        { error: "city_id and section_key required" },
        { status: 400 }
      );
    }

    await pool.query(
      `DELETE FROM site_home_content WHERE city_id = ? AND section_key = ?`,
      [cityId, sectionKey]
    );

    const [cityRows] = await pool.query<CityNameRow[]>(
      "SELECT name FROM cities WHERE id = ?",
      [cityId]
    );
    const citySlug = (cityRows[0]?.name || "").toLowerCase();

    await revalidateWebsite({
      tags: [`home:${citySlug}`],
      paths: [`/${citySlug}`],
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError) {
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
