import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import bcrypt from "bcryptjs";
import pool from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { rateLimit } from "@/lib/rate-limit";
import { parseBody, UserCreateSchema } from "@/lib/validators";
import { requirePermission } from "@/lib/auth-guard";
import { respondError } from "@/lib/api-error";
import {
  RATE_LIMIT_ADMIN_MAX,
  RATE_LIMIT_WINDOW_MS,
  PAGE_SIZE_DEFAULT,
} from "@/lib/constants";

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
  last_login?: string | Date | null;
  roles?: RoleSummary[];
  role_ids?: number[];
  role_name?: string;
  role_slug?: string;
  cities?: CitySummary[];
  city_ids?: number[];
  city_permissions?: { city_id: number; permissions: string[] }[];
}

interface RoleSummary {
  id: number;
  name: string;
  slug: string;
}

interface RoleRow extends RowDataPacket, RoleSummary {
  user_id?: number;
}

interface CitySummary {
  id: number;
  name: string;
  state: string | null;
  code?: string | null;
}

interface CityRow extends RowDataPacket, CitySummary {
  user_id?: number;
}

interface CityPermissionRow extends RowDataPacket {
  user_id?: number;
  city_id: number;
  permission_key: string;
}

interface CountRow extends RowDataPacket {
  total: number | string;
}

interface ExistingUserRow extends RowDataPacket {
  id: number;
  username: string;
  email: string;
}

// ============================================
// GET - paginated list
// ============================================
export async function GET(request: NextRequest) {
  try {
    const rl = rateLimit(request, {
      windowMs: RATE_LIMIT_WINDOW_MS,
      max: RATE_LIMIT_ADMIN_MAX,
    });
    if (!rl.ok) return rl.response;

    await requirePermission(request, ["users.view"]);

    const { searchParams } = new URL(request.url);
    const limit = Math.min(Number(searchParams.get("limit")) || PAGE_SIZE_DEFAULT, 100);
    const offset = Math.max(Number(searchParams.get("offset")) || 0, 0);
    const search = searchParams.get("search")?.trim() || "";
    const roleSlug = searchParams.get("role") || "";
    const status = searchParams.get("status") || "";

    const where: string[] = ["1=1"];
    const params: (string | number)[] = [];

    if (search) {
      where.push("(u.username LIKE ? OR u.email LIKE ? OR u.full_name LIKE ?)");
      const term = `%${search}%`;
      params.push(term, term, term);
    }
    if (status === "Active") where.push("u.is_active = 1");
    if (status === "Inactive") where.push("u.is_active = 0");
    if (roleSlug) {
      where.push(
        `EXISTS (SELECT 1 FROM user_roles ur
                 JOIN roles r ON r.id = ur.role_id
                 WHERE ur.user_id = u.id AND r.slug = ?)`
      );
      params.push(roleSlug);
    }

    const whereClause = where.join(" AND ");

    const [[countRows], [rows]] = await Promise.all([
      pool.query<CountRow[]>(`SELECT COUNT(*) as total FROM users u WHERE ${whereClause}`, params),
      pool.query<UserRow[]>(
        `SELECT u.id, u.username, u.email, u.full_name, u.avatar_url,
                u.role, u.role_id, u.is_active, u.created_at, u.last_login
         FROM users u
         WHERE ${whereClause}
         ORDER BY u.created_at DESC
         LIMIT ${limit} OFFSET ${offset}` ,
        params
      ),
    ]);

    const users = rows;
    const total = Number(countRows[0]?.total) || 0;

    if (users.length > 0) {
      const userIds = users.map((u) => u.id);

      const [[roleRows], [cityRows], [permRows]] = await Promise.all([
        pool.query<RoleRow[]>(
          `SELECT ur.user_id, r.id, r.name, r.slug
           FROM user_roles ur JOIN roles r ON r.id = ur.role_id
           WHERE ur.user_id IN (?)`,
          [userIds]
        ),
        pool.query<CityRow[]>(
          `SELECT uc.user_id, c.id, c.name, c.state, c.code
           FROM user_cities uc JOIN cities c ON c.id = uc.city_id
           WHERE uc.user_id IN (?)`,
          [userIds]
        ),
        pool.query<CityPermissionRow[]>(`SELECT user_id, city_id, permission_key
           FROM user_city_permissions
           WHERE user_id IN (?)`, [userIds]),
      ]);

      const roleMap: Record<number, RoleSummary[]> = {};
      roleRows.forEach((row) => {
        if (row.user_id === undefined) return;
        if (!roleMap[row.user_id]) roleMap[row.user_id] = [];
        roleMap[row.user_id].push({
          id: row.id,
          name: row.name,
          slug: row.slug,
        });
      });

      const cityMap: Record<number, CitySummary[]> = {};
      cityRows.forEach((row) => {
        if (row.user_id === undefined) return;
        if (!cityMap[row.user_id]) cityMap[row.user_id] = [];
        cityMap[row.user_id].push({
          id: row.id,
          name: row.name,
          state: row.state,
          code: row.code,
        });
      });

      const permMap: Record<number, Record<number, string[]>> = {};
      permRows.forEach((row) => {
        if (row.user_id === undefined) return;
        if (!permMap[row.user_id]) permMap[row.user_id] = {};
        if (!permMap[row.user_id][row.city_id]) permMap[row.user_id][row.city_id] = [];
        permMap[row.user_id][row.city_id].push(row.permission_key);
      });

      users.forEach((u) => {
        const roles = roleMap[u.id] || [];
        u.roles = roles;
        u.role_ids = roles.map((r) => r.id);
        const primary = roles.find((r) => r.slug === "admin") || roles[0];
        u.role_name = primary?.name || u.role || undefined;
        u.role_slug = primary?.slug || u.role || undefined;

        u.cities = cityMap[u.id] || [];
        u.city_ids = (cityMap[u.id] || []).map((c) => c.id);

        const userPerms = permMap[u.id] || {};
        u.city_permissions = Object.entries(userPerms).map(([cid, perms]) => ({
          city_id: Number(cid),
          permissions: perms,
        }));
      });
    }

    return NextResponse.json(
      { users, total },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, max-age=10, stale-while-revalidate=60",
        },
      }
    );
  } catch (err) {
    return respondError(err, "GET /api/admin/users");
  }
}

// ============================================
// POST - create user
// ============================================
export async function POST(request: NextRequest) {
  const connection = await pool.getConnection();
  try {
    const rl = rateLimit(request, {
      windowMs: RATE_LIMIT_WINDOW_MS,
      max: 30,
    });
    if (!rl.ok) return rl.response;

    const decoded = await requirePermission(request, ["users.add"]);

    const body = await request.json();
    const parsed = parseBody(UserCreateSchema, body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const {
      username,
      email,
      password,
      full_name,
      avatar_url,
      avatar_public_id,
      role_ids,
      is_active,
      city_ids,
      city_permissions,
    } = parsed.data;

    const [validRoles] = await connection.query<RoleRow[]>(
      `SELECT id, name, slug FROM roles WHERE id IN (?) AND is_active = 1`,
      [role_ids]
    );
    if (validRoles.length !== role_ids.length) {
      return NextResponse.json(
        { error: "One or more selected roles are invalid or inactive" },
        { status: 400 }
      );
    }

    const [existing] = await connection.query<ExistingUserRow[]>(
      "SELECT id, username, email FROM users WHERE username = ? OR email = ?",
      [username, email]
    );
    if (existing.length > 0) {
      const found = existing[0];
      if (found.username === username) {
        return NextResponse.json({ error: "Username is already taken" }, { status: 409 });
      }
      if (found.email === email) {
        return NextResponse.json(
          { error: "Email is already registered" },
          { status: 409 }
        );
      }
    }

    const roleSlugs = validRoles.map((r) => r.slug);
    const primarySlug = roleSlugs.includes("admin") ? "admin" : roleSlugs[0];
    const primaryRoleId =
      validRoles.find((r) => r.slug === primarySlug)?.id ?? validRoles[0].id;

    await connection.beginTransaction();
    try {
      const passwordHash = await bcrypt.hash(password, 10);

      const [result] = await connection.query(
        `INSERT INTO users
         (username, email, password_hash, full_name, avatar_url, avatar_public_id, role, role_id, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          username,
          email,
          passwordHash,
          full_name || username,
          avatar_url || null,
          avatar_public_id || null,
          primarySlug,
          primaryRoleId,
          is_active !== undefined ? (is_active ? 1 : 0) : 1,
        ]
      );

      if (
        typeof result !== "object" ||
        result === null ||
        !("insertId" in result) ||
        typeof result.insertId !== "number"
      ) {
        throw new Error("User insert did not return an ID");
      }
      const newUserId = result.insertId;

      const roleValues = role_ids.map((rid: number) => [newUserId, rid]);
      await connection.query("INSERT INTO user_roles (user_id, role_id) VALUES ?", [
        roleValues,
      ]);

      const cityList: number[] = Array.isArray(city_ids) ? [...city_ids] : [];
      const permList: { city_id: number; permissions: string[] }[] = Array.isArray(
        city_permissions
      )
        ? city_permissions
        : [];

      const citySet = new Set<number>(cityList);
      permList.forEach((cp) => {
        if (cp.permissions && cp.permissions.length > 0) {
          citySet.add(cp.city_id);
        }
      });

      if (citySet.size > 0) {
        const cityValues = Array.from(citySet).map((cid) => [newUserId, cid]);
        await connection.query("INSERT INTO user_cities (user_id, city_id) VALUES ?", [
          cityValues,
        ]);
      }

      const permValues: (string | number)[][] = [];
      permList.forEach((cp) => {
        (cp.permissions || []).forEach((p) => {
          permValues.push([newUserId, cp.city_id, p]);
        });
      });
      if (permValues.length > 0) {
        await connection.query(
          "INSERT INTO user_city_permissions (user_id, city_id, permission_key) VALUES ?",
          [permValues]
        );
      }

      await connection.commit();

      const [newUserRows] = await connection.query<UserRow[]>(
        `SELECT id, username, email, full_name, avatar_url, role, role_id, is_active, created_at
         FROM users WHERE id = ?`,
        [newUserId]
      );
      const created = newUserRows[0];
      if (!created) throw new Error("Created user could not be loaded");

      const [createdRoles] = await connection.query<RoleRow[]>(
        `SELECT r.id, r.name, r.slug FROM user_roles ur
         JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = ?`,
        [newUserId]
      );
      const [createdCities] = await connection.query<CityRow[]>(
        `SELECT c.id, c.name, c.state, c.code FROM user_cities uc
         JOIN cities c ON c.id = uc.city_id WHERE uc.user_id = ?`,
        [newUserId]
      );
      const [createdPerms] = await connection.query<CityPermissionRow[]>(
        `SELECT city_id, permission_key FROM user_city_permissions WHERE user_id = ?`,
        [newUserId]
      );

      created.roles = createdRoles;
      created.role_ids = createdRoles.map((role) => role.id);
      created.cities = createdCities;
      created.city_ids = createdCities.map((city) => city.id);

      const grouped: Record<number, string[]> = {};
      createdPerms.forEach((row) => {
        if (!grouped[row.city_id]) grouped[row.city_id] = [];
        grouped[row.city_id].push(row.permission_key);
      });
      created.city_permissions = Object.entries(grouped).map(([cid, perms]) => ({
        city_id: Number(cid),
        permissions: perms,
      }));

      await logActivity({
        actor: {
          userId: decoded.userId,
          userName: decoded.username || `User #${decoded.userId}`,
        },
        action: "create",
        entityType: "user",
        entityId: newUserId,
        entityName: username,
        changes: {
          username,
          email,
          full_name: full_name || username,
          avatar_url: avatar_url || null,
          role_ids,
          city_permissions: permList,
          is_active: is_active !== undefined ? is_active : true,
        },
        request,
      });

      return NextResponse.json(
        { success: true, message: "User created successfully", user: created },
        { status: 201 }
      );
    } catch (txErr) {
      await connection.rollback();
      throw txErr;
    }
  } catch (err) {
    return respondError(err, "POST /api/admin/users");
  } finally {
    connection.release();
  }
}
