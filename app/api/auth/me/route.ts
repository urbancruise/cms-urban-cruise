import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import jwt from "jsonwebtoken";
import pool from "@/lib/db";
import { env } from "@/lib/env";

interface UserRow extends RowDataPacket {
  id: number;
  username: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  role: string | null;
  role_id: number | null;
  is_active: number | boolean;
  created_at: string | Date;
  last_login: string | Date | null;
}

interface RoleRow extends RowDataPacket {
  id: number;
  name: string;
  slug: string;
  permissions: string | string[] | null;
}

interface CityRow extends RowDataPacket {
  id: number;
  name: string;
  state: string | null;
  code: string | null;
}

interface CityPermissionRow extends RowDataPacket {
  city_id: number;
  permission_key: string;
}

function parsePermissions(raw: unknown): string[] {
  try {
    const parsed: unknown = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (Array.isArray(parsed)) {
      return parsed.filter((permission): permission is string => typeof permission === "string");
    }
    return [];
  } catch {
    return [];
  }
}

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get("token")?.value;
    if (!token) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const decoded = jwt.verify(token, env.JWT_SECRET) as { userId: number };

    const [users] = await pool.query<UserRow[]>(
      `SELECT id, username, email, full_name, avatar_url, role, role_id, is_active, created_at, last_login
       FROM users WHERE id = ?`,
      [decoded.userId]
    );

    if (users.length === 0) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const user = users[0];
    if (!user.is_active) {
      return NextResponse.json({ error: "Account is deactivated" }, { status: 403 });
    }

    const [roles] = await pool.query<RoleRow[]>(
      `SELECT r.id, r.name, r.slug, r.permissions
       FROM user_roles ur
       JOIN roles r ON r.id = ur.role_id
       WHERE ur.user_id = ? AND r.is_active = 1`,
      [user.id]
    );
    let roleSlugs: string[] = roles.map((r) => r.slug);
    if (roleSlugs.length === 0 && user.role) roleSlugs = [user.role];

    const primaryRole = roleSlugs.includes("admin") ? "admin" : roleSlugs[0] || "user";

    const permissionSet = new Set<string>();
    roles.forEach((r) => {
      parsePermissions(r.permissions).forEach((p) => permissionSet.add(p));
    });

    let permissions: string[] = Array.from(permissionSet);

    // ✅ Admin gets everything — client `hasPermission` bypasses for admin anyway,
    // but a non-empty list helps non-context guards on the client.
    if (roleSlugs.includes("admin")) {
      permissions = []; // AuthContext.hasPermission returns true for admin
    }

    const [cityRows] = await pool.query<CityRow[]>(
      `SELECT c.id, c.name, c.state, c.code
       FROM user_cities uc
       JOIN cities c ON c.id = uc.city_id
       WHERE uc.user_id = ?`,
      [user.id]
    );

    const [cityPermRows] = await pool.query<CityPermissionRow[]>(
      `SELECT city_id, permission_key
       FROM user_city_permissions
       WHERE user_id = ?`,
      [user.id]
    );

    const cityPermMap: Record<number, string[]> = {};
    cityPermRows.forEach((row) => {
      if (!cityPermMap[row.city_id]) cityPermMap[row.city_id] = [];
      cityPermMap[row.city_id].push(row.permission_key);
    });

    const city_permissions = Object.entries(cityPermMap).map(([cityId, perms]) => ({
      city_id: Number(cityId),
      permissions: perms,
    }));

    return NextResponse.json(
      {
        user: {
          ...user,
          avatar_url: user.avatar_url || null,
          role: primaryRole,
          roles: roleSlugs,
          role_ids: roles.map((r) => r.id),
          permissions,
          cities: cityRows,
          city_ids: cityRows.map((c) => c.id),
          city_permissions,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 });
    }
    console.error("Get user error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
