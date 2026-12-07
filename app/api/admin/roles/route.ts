import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import jwt from "jsonwebtoken";
import pool from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { rateLimit } from "@/lib/rate-limit";
import { parseBody, RoleCreateSchema } from "@/lib/validators";

interface RoleRow extends RowDataPacket {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  permissions: string | string[] | null;
  is_system: number | boolean;
  is_active: number | boolean;
  created_at: string | Date;
}

interface IdRow extends RowDataPacket {
  id: number;
}

function getHttpError(error: unknown): { status: number; message: string } | null {
  if (typeof error !== "object" || error === null || !("status" in error)) return null;
  const { status, message } = error as { status?: unknown; message?: unknown };
  return typeof status === "number" && typeof message === "string"
    ? { status, message }
    : null;
}

// ============================================
// Auth
// ============================================
async function requireAdmin(request: NextRequest) {
  const token = request.cookies.get("token")?.value;
  if (!token) throw { status: 401, message: "Not authenticated" };

  const decoded = jwt.verify(token, process.env.JWT_SECRET || "fallback_secret") as {
    userId: number;
    role: string;
    roles?: string[];
    username?: string;
  };

  const isAdmin =
    decoded.role === "admin" ||
    (Array.isArray(decoded.roles) && decoded.roles.includes("admin"));

  if (!isAdmin) throw { status: 403, message: "Access denied. Admin only." };
  return decoded;
}

// ============================================
// Helpers
// ============================================
function parsePermissions(raw: unknown): string[] {
  try {
    const parsed: unknown = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (Array.isArray(parsed)) return parsed.filter((permission): permission is string => typeof permission === "string");
    return [];
  } catch {
    return [];
  }
}

// ============================================
// GET all roles
// ============================================
export async function GET(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 120 });
    if (!rl.ok) return rl.response!;

    await requireAdmin(request);

    const [rows] = await pool.query<RoleRow[]>(
      `SELECT id, name, slug, description, permissions, is_system, is_active, created_at
       FROM roles
       ORDER BY is_system DESC, name ASC`
    );

    const roles = rows.map((r) => ({
      ...r,
      permissions: parsePermissions(r.permissions),
      is_system: Boolean(r.is_system),
      is_active: Boolean(r.is_active),
    }));

    return NextResponse.json(
      { roles },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, max-age=30, stale-while-revalidate=120",
        },
      }
    );
  } catch (err: unknown) {
    const httpError = getHttpError(err);
    if (httpError) {
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    }
    console.error("Get roles error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// ============================================
// POST create role
// ============================================
export async function POST(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 30 });
    if (!rl.ok) return rl.response!;

    const decoded = await requireAdmin(request);

    const body = await request.json();

    // ✅ Validate input
    const parsed = parseBody(RoleCreateSchema, body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { name, slug, description, permissions, is_active } = parsed.data;

    // Uniqueness check
    const [existing] = await pool.query<IdRow[]>(
      "SELECT id FROM roles WHERE name = ? OR slug = ?",
      [name, slug]
    );
    if (existing.length > 0) {
      return NextResponse.json(
        { error: "Role name or slug already exists" },
        { status: 409 }
      );
    }

    const permsArray = Array.isArray(permissions) ? permissions : [];

    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO roles (name, slug, description, permissions, is_active, is_system)
       VALUES (?, ?, ?, ?, ?, FALSE)`,
      [
        name,
        slug,
        description || null,
        JSON.stringify(permsArray),
        is_active !== false ? 1 : 0,
      ]
    );

    const [newRoleRows] = await pool.query<RoleRow[]>("SELECT * FROM roles WHERE id = ?", [
      result.insertId,
    ]);
    const role = newRoleRows[0];
    if (!role) throw new Error("Created role could not be loaded");

    // Log activity
    await logActivity({
      actor: {
        userId: decoded.userId,
        userName: decoded.username || `User #${decoded.userId}`,
      },
      action: "create",
      entityType: "role",
      entityId: result.insertId,
      entityName: name,
      changes: {
        name,
        slug,
        description: description || null,
        permissions: permsArray,
        is_active: is_active !== false,
      },
      request,
    });

    return NextResponse.json(
      {
        success: true,
        message: "Role created successfully",
        role: {
          ...role,
          permissions: parsePermissions(role.permissions),
          is_system: Boolean(role.is_system),
          is_active: Boolean(role.is_active),
        },
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const httpError = getHttpError(err);
    if (httpError) {
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    }
    console.error("Create role error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
