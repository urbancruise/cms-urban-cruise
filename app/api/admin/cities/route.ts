import { getHttpErrorDetails } from "@/lib/error-message";
// cms-urban-cruise/app/api/admin/cities/route.ts
import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import pool from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { rateLimit } from "@/lib/rate-limit";
import { parseBody, CityCreateSchema } from "@/lib/validators";
import { revalidateWebsite } from "@/lib/revalidate";
import { WEBSITE_PAGE_PERMISSION_KEYS } from "@/lib/website-page-permissions";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";

interface CityPermissionRoleRow extends RowDataPacket {
  slug: string;
  permissions: string | string[] | null;
}

interface CityRow extends RowDataPacket {
  id: number;
  name: string;
  state: string | null;
  country: string | null;
  code: string | null;
  description: string | null;
  image_url: string | null;
  image_public_id: string | null;
  is_active: number | boolean;
  created_at: string | Date;
  updated_at?: string | Date;
}

interface IdRow extends RowDataPacket {
  id: number;
}

// ============================================
// Auth helpers
// ============================================
async function requireAuth(request: NextRequest) {
  const token = request.cookies.get("token")?.value;
  if (!token) throw { status: 401, message: "Not authenticated" };

  return jwt.verify(
    token,
    process.env.JWT_SECRET || "fallback_secret"
  ) as {
    userId: number;
    role: string;
    roles?: string[];
    username?: string;
  };
}

async function requireCityReadAccess(request: NextRequest) {
  const decoded = await requireAuth(request);

  const isAdmin =
    decoded.role === "admin" ||
    (Array.isArray(decoded.roles) && decoded.roles.includes("admin"));
  if (isAdmin) return decoded;

  const [rows] = await pool.query<CityPermissionRoleRow[]>(
    `SELECT r.slug, r.permissions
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
    "cities.view",
    "urbancruisewebsite.view",
    "urbancruise.home.view",
    "urbancruise.vehicles.view",
    ...WEBSITE_PAGE_PERMISSION_KEYS,
  ];

  if (!allowed.some((permission) => permissionSet.has(permission))) {
    const placeholders = WEBSITE_PAGE_PERMISSION_KEYS.map(() => "?").join(", ");
    const [cityPermissions] = await pool.query<RowDataPacket[]>(
      `SELECT 1 AS allowed
       FROM user_cities uc
       JOIN user_city_permissions ucp
         ON ucp.user_id = uc.user_id AND ucp.city_id = uc.city_id
       WHERE uc.user_id = ?
         AND ucp.permission_key IN (${placeholders})
       LIMIT 1`,
      [decoded.userId, ...WEBSITE_PAGE_PERMISSION_KEYS]
    );
    if (cityPermissions.length === 0) {
      throw { status: 403, message: "Access denied." };
    }
  }

  return decoded;
}

async function requireAdmin(request: NextRequest) {
  const decoded = await requireAuth(request);

  const isAdmin =
    decoded.role === "admin" ||
    (Array.isArray(decoded.roles) && decoded.roles.includes("admin"));

  if (!isAdmin) throw { status: 403, message: "Access denied. Admin only." };
  return decoded;
}

// ============================================
// Normalize empty strings → null
// ============================================
const norm = <T>(value: T | undefined): T | null =>
  value === "" || value === undefined ? null : value;

// ============================================
// GET all cities
// ============================================
export async function GET(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 120 });
    if (!rl.ok) return rl.response!;

    await requireCityReadAccess(request);

    const { searchParams } = new URL(request.url);
    const activeOnly = searchParams.get("active") === "true";
    const search = searchParams.get("search") || "";

    let query = `SELECT id, name, state, country, code, description,
                        image_url, image_public_id, is_active, created_at
                 FROM cities WHERE 1=1`;
    const params: (string | number)[] = [];

    if (activeOnly) query += " AND is_active = 1";
    if (search) {
      query += " AND (name LIKE ? OR state LIKE ? OR code LIKE ?)";
      const term = `%${search}%`;
      params.push(term, term, term);
    }
    query += " ORDER BY name ASC";

    const [rows] = await pool.query<CityRow[]>(query, params);

    return NextResponse.json(
      { cities: rows },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, max-age=30, stale-while-revalidate=120",
        },
      }
    );
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError) {
      return NextResponse.json(
        { error: httpError.message },
        { status: httpError.status }
      );
    }
    console.error("Get cities error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// ============================================
// POST create city
// ============================================
export async function POST(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 30 });
    if (!rl.ok) return rl.response!;

    const decoded = await requireAdmin(request);
    const body = await request.json();

    console.log("[POST city] body:", JSON.stringify(body, null, 2));

    const parsed = parseBody(CityCreateSchema, body);
    if (!parsed.ok) {
      console.error("[POST city] Validation failed:", parsed.error);
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const {
      name,
      state,
      country,
      code,
      description,
      image_url,
      image_public_id,
      is_active,
    } = parsed.data;

    const [existing] = await pool.query<IdRow[]>(
      "SELECT id FROM cities WHERE name = ? AND (state = ? OR (state IS NULL AND ? IS NULL))",
      [name, norm(state), norm(state)]
    );
    if (existing.length > 0) {
      return NextResponse.json(
        { error: "City already exists in this state" },
        { status: 409 }
      );
    }

    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO cities
         (name, state, country, code, description, image_url, image_public_id, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name,
        norm(state),
        norm(country) || "India",
        norm(code),
        norm(description),
        norm(image_url),
        norm(image_public_id),
        is_active !== false ? 1 : 0,
      ]
    );

    const [newCity] = await pool.query<CityRow[]>(
      "SELECT * FROM cities WHERE id = ?",
      [result.insertId]
    );

    // Revalidate public website
    await revalidateWebsite({
      tags: ["cities"],
      paths: ["/", "/sitemap.xml"],
    });

    await logActivity({
      actor: {
        userId: decoded.userId,
        userName: decoded.username || `User #${decoded.userId}`,
      },
      action: "create",
      entityType: "city",
      entityId: result.insertId,
      entityName: name,
      changes: {
        name,
        state: norm(state),
        country: norm(country) || "India",
        code: norm(code),
        image_url: norm(image_url),
        is_active: is_active !== false,
      },
      request,
    });

    return NextResponse.json(
      {
        success: true,
        message: "City created successfully",
        city: newCity[0],
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError) {
      return NextResponse.json(
        { error: httpError.message },
        { status: httpError.status }
      );
    }
    console.error("Create city error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
