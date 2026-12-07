import { getHttpErrorDetails } from "@/lib/error-message";
// cms-urban-cruise/app/api/admin/cities/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import pool from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { rateLimit } from "@/lib/rate-limit";
import { parseBody, CityUpdateSchema } from "@/lib/validators";
import { revalidateWebsite } from "@/lib/revalidate";
import { deleteImage } from "@/lib/cloudinary";
import type { RowDataPacket } from "mysql2/promise";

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
  created_at?: string | Date;
  updated_at?: string | Date;
}

interface CityEditableRow extends RowDataPacket {
  name: string;
  state: string | null;
  country: string | null;
  code: string | null;
  description: string | null;
  image_url: string | null;
  image_public_id: string | null;
  is_active: number | boolean;
}

interface IdRow extends RowDataPacket {
  id: number;
}

interface CountRow extends RowDataPacket {
  count: number | string;
}

interface CityDeleteRow extends RowDataPacket {
  id: number;
  name: string;
  image_public_id: string | null;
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
  const userRoles = rows;
  if (userRoles.length === 0) {
    throw { status: 403, message: "Access denied." };
  }

  const permissionSet = new Set<string>();
  userRoles.forEach((r) => {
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
  ];

  if (!allowed.some((permission) => permissionSet.has(permission))) {
    throw { status: 403, message: "Access denied." };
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
// GET single city
// ============================================
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 120 });
    if (!rl.ok) return rl.response!;

    await requireCityReadAccess(request);

    const { id } = await params;
    const cityId = parseInt(id, 10);
    if (isNaN(cityId)) {
      return NextResponse.json(
        { error: "Invalid city ID" },
        { status: 400 }
      );
    }

    const [rows] = await pool.query<CityRow[]>(
      `SELECT id, name, state, country, code, description,
              image_url, image_public_id, is_active, created_at, updated_at
       FROM cities WHERE id = ?`,
      [cityId]
    );

    const city = rows[0];
    if (!city) {
      return NextResponse.json(
        { error: "City not found" },
        { status: 404 }
      );
    }

    const [userCountRows] = await pool.query<CountRow[]>(
      "SELECT COUNT(*) as count FROM user_cities WHERE city_id = ?",
      [cityId]
    );

    return NextResponse.json(
      {
        city: {
          ...city,
          user_count: Number(userCountRows[0]?.count) || 0,
        },
      },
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
    console.error("Get city error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// ============================================
// PUT update city
// ============================================
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 30 });
    if (!rl.ok) return rl.response!;

    const decoded = await requireAdmin(request);
    const { id } = await params;
    const cityId = parseInt(id, 10);

    if (isNaN(cityId)) {
      return NextResponse.json(
        { error: "Invalid city ID" },
        { status: 400 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    console.log("[PUT city] body:", JSON.stringify(body, null, 2));

    const parsed = parseBody(CityUpdateSchema, body);
    if (!parsed.ok) {
      console.error("[PUT city] Validation failed:", parsed.error);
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

    const [existingRows] = await pool.query<CityEditableRow[]>(
      `SELECT name, state, country, code, description,
              image_url, image_public_id, is_active
       FROM cities WHERE id = ?`,
      [cityId]
    );
    const existing = existingRows[0];
    if (!existing) {
      return NextResponse.json(
        { error: "City not found" },
        { status: 404 }
      );
    }

    // Uniqueness check
    if (name || state !== undefined) {
      const newName = name || existing.name;
      const newState = state !== undefined ? state : existing.state;
      const [dupCheck] = await pool.query<IdRow[]>(
        `SELECT id FROM cities
         WHERE name = ? AND (state = ? OR (state IS NULL AND ? IS NULL)) AND id != ?`,
        [newName, norm(newState), norm(newState), cityId]
      );
      if (dupCheck.length > 0) {
        return NextResponse.json(
          { error: "Another city with this name already exists in this state" },
          { status: 409 }
        );
      }
    }

    const fields: string[] = [];
    const values: (string | number | null)[] = [];

    if (name !== undefined) {
      fields.push("name = ?");
      values.push(name);
    }
    if (state !== undefined) {
      fields.push("state = ?");
      values.push(norm(state));
    }
    if (country !== undefined) {
      fields.push("country = ?");
      values.push(norm(country) || "India");
    }
    if (code !== undefined) {
      fields.push("code = ?");
      values.push(norm(code));
    }
    if (description !== undefined) {
      fields.push("description = ?");
      values.push(norm(description));
    }

    // Image handling
    if (image_url !== undefined) {
      fields.push("image_url = ?");
      values.push(norm(image_url));

      // Clean up old Cloudinary asset if replaced with a different one
      if (
        image_url &&
        existing.image_public_id &&
        existing.image_public_id !== image_public_id
      ) {
        deleteImage(existing.image_public_id).catch(() => {});
      }
    }
    if (image_public_id !== undefined) {
      fields.push("image_public_id = ?");
      values.push(norm(image_public_id));
    }

    if (is_active !== undefined) {
      fields.push("is_active = ?");
      values.push(is_active ? 1 : 0);
    }

    if (fields.length === 0) {
      return NextResponse.json(
        { error: "No fields to update" },
        { status: 400 }
      );
    }

    values.push(cityId);
    await pool.query(
      `UPDATE cities SET ${fields.join(", ")} WHERE id = ?`,
      values
    );

    const [updated] = await pool.query<CityRow[]>(
      "SELECT * FROM cities WHERE id = ?",
      [cityId]
    );
    const updatedCity = updated[0];

    // Revalidate public website
    await revalidateWebsite({
      tags: ["cities"],
      paths: ["/", "/sitemap.xml"],
    });

    try {
      await logActivity({
        actor: {
          userId: decoded.userId,
          userName: decoded.username || `User #${decoded.userId}`,
        },
        action: "update",
        entityType: "city",
        entityId: cityId,
        entityName: name || existing.name,
        changes: {
          before: {
            name: existing.name,
            state: existing.state,
            country: existing.country,
            code: existing.code,
            image_url: existing.image_url,
            is_active: Boolean(existing.is_active),
          },
          after: {
            name: name || existing.name,
            state: state ?? existing.state,
            country: country || existing.country,
            code: code ?? existing.code,
            image_url:
              image_url !== undefined ? image_url : existing.image_url,
            is_active:
              is_active !== undefined
                ? is_active
                : Boolean(existing.is_active),
          },
        },
        request,
      });
    } catch (logErr) {
      console.error("Log activity failed (non-fatal):", logErr);
    }

    return NextResponse.json({
      success: true,
      message: "City updated successfully",
      city: updatedCity,
    });
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError) {
      return NextResponse.json(
        { error: httpError.message },
        { status: httpError.status }
      );
    }
    console.error("Update city error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// ============================================
// DELETE city
// ============================================
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 20 });
    if (!rl.ok) return rl.response!;

    const decoded = await requireAdmin(request);
    const { id } = await params;
    const cityId = parseInt(id, 10);

    if (isNaN(cityId)) {
      return NextResponse.json(
        { error: "Invalid city ID" },
        { status: 400 }
      );
    }

    const [rows] = await pool.query<CityDeleteRow[]>(
      "SELECT id, name, image_public_id FROM cities WHERE id = ?",
      [cityId]
    );
    const city = rows[0];
    if (!city) {
      return NextResponse.json(
        { error: "City not found" },
        { status: 404 }
      );
    }

    const [userRows] = await pool.query<CountRow[]>(
      "SELECT COUNT(*) as count FROM user_cities WHERE city_id = ?",
      [cityId]
    );
    const userCount = Number(userRows[0]?.count) || 0;
    if (userCount > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete city. ${userCount} user(s) have access to it. Please remove their access first.`,
        },
        { status: 400 }
      );
    }

    // Clean up Cloudinary image
    if (city.image_public_id) {
      deleteImage(city.image_public_id).catch(() => {});
    }

    await pool.query("DELETE FROM cities WHERE id = ?", [cityId]);

    await revalidateWebsite({
      tags: ["cities"],
      paths: ["/", "/sitemap.xml"],
    });

    try {
      await logActivity({
        actor: {
          userId: decoded.userId,
          userName: decoded.username || `User #${decoded.userId}`,
        },
        action: "delete",
        entityType: "city",
        entityId: cityId,
        entityName: city.name,
        changes: { deleted: true },
        request,
      });
    } catch (logErr) {
      console.error("Log activity failed (non-fatal):", logErr);
    }

    return NextResponse.json({
      success: true,
      message: "City deleted successfully",
    });
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError) {
      return NextResponse.json(
        { error: httpError.message },
        { status: httpError.status }
      );
    }
    console.error("Delete city error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}