import { NextRequest } from "next/server";
import jwt from "jsonwebtoken";
import pool from "@/lib/db";
import { env } from "@/lib/env";

export type AuthUser = {
  userId: number;
  role: string;
  roles?: string[];
  username?: string;
};

export async function requireWebsiteCityAccess(
  request: NextRequest,
  cityId: number,
  permissionKey: string
): Promise<AuthUser> {
  const token = request.cookies.get("token")?.value;
  if (!token) throw { status: 401, message: "Not authenticated" };

  let decoded: AuthUser;
  try {
    decoded = jwt.verify(
      token,
      env.JWT_SECRET
    ) as AuthUser;
  } catch {
    throw { status: 401, message: "Invalid or expired session" };
  }

  const isAdmin =
    decoded.role === "admin" ||
    (Array.isArray(decoded.roles) && decoded.roles.includes("admin"));
  if (isAdmin) return decoded;

  const [cityRows] = (await pool.query(
    "SELECT city_id FROM user_cities WHERE user_id = ? AND city_id = ? LIMIT 1",
    [decoded.userId, cityId]
  )) as [Array<{ city_id: number }>, unknown];
  if (cityRows.length === 0) {
    throw { status: 403, message: "You are not assigned to this city." };
  }

  const [cityPermissionRows] = (await pool.query(
    `SELECT permission_key
     FROM user_city_permissions
     WHERE user_id = ? AND city_id = ?`,
    [decoded.userId, cityId]
  )) as [Array<{ permission_key: string }>, unknown];
  if (cityPermissionRows.length > 0) {
    if (cityPermissionRows.some((row) => row.permission_key === permissionKey)) {
      return decoded;
    }
    throw { status: 403, message: "Access denied for this city." };
  }

  const [rows] = (await pool.query(
    `SELECT r.permissions
     FROM user_roles ur
     JOIN roles r ON r.id = ur.role_id
     WHERE ur.user_id = ? AND r.is_active = 1`,
    [decoded.userId]
  )) as [Array<{ permissions: unknown }>, unknown];

  const hasAccess = rows.some((row) => {
    try {
      const permissions = Array.isArray(row.permissions)
        ? row.permissions
        : typeof row.permissions === "string"
          ? JSON.parse(row.permissions)
          : [];
      return (
        Array.isArray(permissions) &&
        (permissions.includes(permissionKey) ||
          permissions.includes("urbancruisewebsite.view"))
      );
    } catch {
      return false;
    }
  });

  if (!hasAccess) throw { status: 403, message: "Access denied." };
  return decoded;
}
