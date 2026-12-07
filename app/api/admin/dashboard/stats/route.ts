import { getHttpErrorDetails } from "@/lib/error-message";
import { NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import jwt from "jsonwebtoken";
import pool from "@/lib/db";
import { cachedJson } from "@/lib/api-cache";
import { rateLimit } from "@/lib/rate-limit";

interface CountActiveRow extends RowDataPacket {
  total: number | string;
  active: number | string | null;
}

interface CountRow extends RowDataPacket {
  count: number | string;
}

interface RecentActivityRow extends RowDataPacket {
  type: "user" | "role" | "city";
  id: number;
  title: string;
  description: string;
  created_at: string | Date;
}

async function requireAuth(request: NextRequest) {
  const token = request.cookies.get("token")?.value;
  if (!token) throw { status: 401, message: "Not authenticated" };
  return jwt.verify(token, process.env.JWT_SECRET || "fallback_secret") as {
    userId: number;
    role: string;
  };
}

export async function GET(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 120 });
    if (!rl.ok) return rl.response!;

    await requireAuth(request);

    // ✅ Run queries in parallel
    const [
      [usersRow],
      [rolesRow],
      [citiesRow],
      [thisMonth],
      [lastMonth],
      [recentUsers],
      [recentRoles],
      [recentCities],
    ] = await Promise.all([
      pool.query<CountActiveRow[]>("SELECT COUNT(*) as total, SUM(is_active) as active FROM users"),
      pool.query<CountActiveRow[]>("SELECT COUNT(*) as total, SUM(is_active) as active FROM roles"),
      pool.query<CountActiveRow[]>("SELECT COUNT(*) as total, SUM(is_active) as active FROM cities"),
      pool.query<CountRow[]>(
        "SELECT COUNT(*) as count FROM users WHERE created_at >= DATE_FORMAT(NOW(), '%Y-%m-01')"
      ),
      pool.query<CountRow[]>(
        `SELECT COUNT(*) as count FROM users
         WHERE created_at >= DATE_FORMAT(NOW() - INTERVAL 1 MONTH, '%Y-%m-01')
           AND created_at < DATE_FORMAT(NOW(), '%Y-%m-01')`
      ),
      pool.query<RecentActivityRow[]>(
        `SELECT 'user' as type, id, username as title,
                CONCAT(full_name, ' (@', username, ') registered') as description,
                created_at
         FROM users ORDER BY created_at DESC LIMIT 5`
      ),
      pool.query<RecentActivityRow[]>(
        `SELECT 'role' as type, id, name as title,
                CONCAT('Role "', name, '" created') as description,
                created_at
         FROM roles ORDER BY created_at DESC LIMIT 5`
      ),
      pool.query<RecentActivityRow[]>(
        `SELECT 'city' as type, id, name as title,
                CONCAT('City "', name, '" added') as description,
                created_at
         FROM cities ORDER BY created_at DESC LIMIT 5`
      ),
    ]);

    const u = usersRow[0];
    const r = rolesRow[0];
    const c = citiesRow[0];
    const tm = thisMonth[0];
    const lm = lastMonth[0];
    if (!u || !r || !c || !tm || !lm) {
      throw new Error("Dashboard statistics query returned no rows");
    }

    const thisMonthCount = Number(tm.count) || 0;
    const lastMonthCount = Number(lm.count) || 0;
    const userGrowth =
      lastMonthCount === 0
        ? thisMonthCount > 0
          ? 100
          : 0
        : Math.round(((thisMonthCount - lastMonthCount) / lastMonthCount) * 100);

    const timeAgo = (date: string | Date) => {
      const diff = Date.now() - new Date(date).getTime();
      const m = Math.floor(diff / 60000);
      if (m < 1) return "Just now";
      if (m < 60) return `${m}m ago`;
      const h = Math.floor(m / 60);
      if (h < 24) return `${h}h ago`;
      return `${Math.floor(h / 24)}d ago`;
    };

    const recentActivity = [
      ...recentUsers,
      ...recentRoles,
      ...recentCities,
    ]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 6)
      .map((row) => ({ ...row, time_ago: timeAgo(row.created_at) }));

    return cachedJson(
      {
        stats: {
          totalUsers: Number(u.total) || 0,
          activeUsers: Number(u.active) || 0,
          totalRoles: Number(r.total) || 0,
          activeRoles: Number(r.active) || 0,
          totalCities: Number(c.total) || 0,
          activeCities: Number(c.active) || 0,
          userGrowth,
        },
        recentActivity,
      },
      { ttl: 30, swr: 120 }
    );
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError) {
      return Response.json({ error: httpError.message }, { status: httpError.status });
    }
    console.error("Dashboard stats error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
