import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import jwt from "jsonwebtoken";
import pool from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { rateLimit } from "@/lib/rate-limit";
import { parseBody, RoleUpdateSchema } from "@/lib/validators";
import { getErrorMessage } from "@/lib/error-message";

interface RoleRow extends RowDataPacket {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  permissions: string | string[] | null;
  is_system: number | boolean;
  is_active: number | boolean;
  created_at?: string | Date;
}

interface CountRow extends RowDataPacket {
  count: number | string;
}

interface RoleDeleteRow extends RowDataPacket {
  is_system: number | boolean;
  slug: string;
  name: string;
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
// GET single role
// ============================================
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 120 });
    if (!rl.ok) return rl.response!;

    await requireAdmin(request);
    const { id } = await params;
    const roleId = parseInt(id, 10);
    if (isNaN(roleId)) {
      return NextResponse.json({ error: "Invalid role ID" }, { status: 400 });
    }

    const [rows] = await pool.query<RoleRow[]>(
      `SELECT id, name, slug, description, permissions, is_system, is_active, created_at
       FROM roles WHERE id = ?`,
      [roleId]
    );

    const role = rows[0];
    if (!role) {
      return NextResponse.json({ error: "Role not found" }, { status: 404 });
    }

    // Count users assigned to this role
    const [userCountRows] = await pool.query<CountRow[]>(
      "SELECT COUNT(*) as count FROM user_roles WHERE role_id = ?",
      [roleId]
    );

    return NextResponse.json(
      {
        role: {
          ...role,
          permissions: parsePermissions(role.permissions),
          is_system: Boolean(role.is_system),
          is_active: Boolean(role.is_active),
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
    const httpError = getHttpError(err);
    if (httpError) {
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    }
    console.error("Get role error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// ============================================
// PUT — update role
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
    const roleId = parseInt(id, 10);

    if (isNaN(roleId)) {
      return NextResponse.json({ error: "Invalid role ID" }, { status: 400 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    // ✅ Validate input
    const parsed = parseBody(RoleUpdateSchema, body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const { name, slug, description, permissions, is_active } = parsed.data;

    // Load existing role
    const [existingRows] = await pool.query<RoleRow[]>(
      `SELECT id, name, slug, description, permissions, is_system, is_active
       FROM roles WHERE id = ?`,
      [roleId]
    );

    const existing = existingRows[0];
    if (!existing) {
      return NextResponse.json({ error: "Role not found" }, { status: 404 });
    }

    // Guard: don't rename Admin
    if (existing.slug === "admin" && name && name !== existing.name) {
      return NextResponse.json(
        { error: "Cannot rename the Admin role" },
        { status: 400 }
      );
    }

    // Guard: slug is immutable
    if (slug && slug !== existing.slug) {
      return NextResponse.json(
        { error: "Slug cannot be changed after creation" },
        { status: 400 }
      );
    }

    // Guard: name uniqueness
    if (name && name !== existing.name) {
      const [nameCheck] = await pool.query<IdRow[]>(
        `SELECT id FROM roles WHERE name = ? AND id != ?`,
        [name, roleId]
      );
      if (nameCheck.length > 0) {
        return NextResponse.json(
          { error: "A role with this name already exists" },
          { status: 409 }
        );
      }
    }

    const fields: string[] = [];
    const values: (string | number | null)[] = [];

    if (name !== undefined && name !== null && name !== "") {
      fields.push("name = ?");
      values.push(name);
    }

    if (description !== undefined) {
      fields.push("description = ?");
      values.push(description || null);
    }

    if (permissions !== undefined) {
      const permsArray = Array.isArray(permissions) ? permissions : [];
      fields.push("permissions = ?");
      values.push(JSON.stringify(permsArray));
    }

    if (is_active !== undefined) {
      fields.push("is_active = ?");
      values.push(is_active ? 1 : 0);
    }

    if (fields.length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 });
    }

    values.push(roleId);
    await pool.query(`UPDATE roles SET ${fields.join(", ")} WHERE id = ?`, values);

    const [updatedRows] = await pool.query<RoleRow[]>(`SELECT * FROM roles WHERE id = ?`, [
      roleId,
    ]);
    const updatedRole = updatedRows[0];
    if (!updatedRole) throw new Error("Updated role could not be loaded");

    // Log activity
    try {
      await logActivity({
        actor: {
          userId: decoded.userId,
          userName: decoded.username || `User #${decoded.userId}`,
        },
        action: "update",
        entityType: "role",
        entityId: roleId,
        entityName: name || existing.name,
        changes: {
          before: {
            name: existing.name,
            description: existing.description,
            permissions: parsePermissions(existing.permissions),
            is_active: Boolean(existing.is_active),
          },
          after: {
            name: name || existing.name,
            description: description ?? existing.description,
            permissions:
              permissions !== undefined
                ? permissions
                : parsePermissions(existing.permissions),
            is_active: is_active !== undefined ? is_active : Boolean(existing.is_active),
          },
        },
        request,
      });
    } catch (logErr) {
      console.error("Log activity failed (non-fatal):", logErr);
    }

    return NextResponse.json({
      success: true,
      message: "Role updated successfully",
      role: {
        ...updatedRole,
        permissions: parsePermissions(updatedRole.permissions),
        is_system: Boolean(updatedRole.is_system),
        is_active: Boolean(updatedRole.is_active),
      },
    });
  } catch (err: unknown) {
    const httpError = getHttpError(err);
    if (httpError) {
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    }
    console.error("Update role error:", err);
    return NextResponse.json(
      { error: "Internal server error: " + getErrorMessage(err, "unknown") },
      { status: 500 }
    );
  }
}

// ============================================
// DELETE — delete role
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
    const roleId = parseInt(id, 10);

    if (isNaN(roleId)) {
      return NextResponse.json({ error: "Invalid role ID" }, { status: 400 });
    }

    const [rows] = await pool.query<RoleDeleteRow[]>(
      "SELECT is_system, slug, name FROM roles WHERE id = ?",
      [roleId]
    );
    const role = rows[0];
    if (!role) {
      return NextResponse.json({ error: "Role not found" }, { status: 404 });
    }

    if (role.slug === "admin") {
      return NextResponse.json(
        { error: "Cannot delete the Admin role" },
        { status: 400 }
      );
    }

    const [users] = await pool.query<CountRow[]>(
      "SELECT COUNT(*) as count FROM user_roles WHERE role_id = ?",
      [roleId]
    );
    const count = users[0]?.count ?? 0;
    if (Number(count) > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete role. ${count} user(s) are assigned to it. Please reassign them first.`,
        },
        { status: 400 }
      );
    }

    await pool.query("DELETE FROM roles WHERE id = ?", [roleId]);

    try {
      await logActivity({
        actor: {
          userId: decoded.userId,
          userName: decoded.username || `User #${decoded.userId}`,
        },
        action: "delete",
        entityType: "role",
        entityId: roleId,
        entityName: role.name,
        changes: { deleted: true },
        request,
      });
    } catch (logErr) {
      console.error("Log activity failed (non-fatal):", logErr);
    }

    return NextResponse.json({
      success: true,
      message: "Role deleted successfully",
    });
  } catch (err: unknown) {
    const httpError = getHttpError(err);
    if (httpError) {
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    }
    console.error("Delete role error:", err);
    return NextResponse.json(
      { error: "Internal server error: " + getErrorMessage(err, "unknown") },
      { status: 500 }
    );
  }
}
