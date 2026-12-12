import { getHttpErrorDetails } from "@/lib/error-message";
import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import jwt from "jsonwebtoken";
import pool from "@/lib/db";
import { env } from "@/lib/env";
import { rateLimit } from "@/lib/rate-limit";

interface MonthlyCountRow extends RowDataPacket {
  month: string;
  count: number | string;
}

interface CountActiveRow extends RowDataPacket {
  total: number | string;
  active: number | string | null;
}

interface CountRow extends RowDataPacket {
  count: number | string;
}

interface RoleDistributionRow extends RowDataPacket {
  slug: string;
  name: string;
  count: number | string;
}

interface CityDistributionRow extends RowDataPacket {
  city: string;
  state: string | null;
  code: string | null;
  count: number | string;
}

async function requireAuth(request: NextRequest) {
  const token = request.cookies.get("token")?.value;
  if (!token) throw { status: 401, message: "Not authenticated" };
  return jwt.verify(token, env.JWT_SECRET) as {
    userId: number;
    role: string;
  };
}

function buildMonthScaffold(
  months: number,
  rows: { month: string; count: number | string }[]
) {
  const map = new Map(rows.map((r) => [r.month, Number(r.count)]));
  const out: { month: string; label: string; count: number }[] = [];
  const now = new Date();

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleString("en-US", { month: "short" });
    out.push({ month: key, label, count: map.get(key) ?? 0 });
  }
  return out;
}

export async function GET(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 60 });
    if (!rl.ok) return rl.response!;

    await requireAuth(request);

    const [
      [monthlyUsersRows],
      [monthlyRolesRows],
      [monthlyCitiesRows],
      [roleDist],
      [cityDist],
      [[usersKpi]],
      [[rolesKpi]],
      [[citiesKpi]],
      [[thisMonthUsers]],
      [[lastMonthUsers]],
      [[todayUsers]],
      [[todayRoles]],
      [[todayCities]],
    ] = await Promise.all([
      pool.query<MonthlyCountRow[]>(
        `SELECT DATE_FORMAT(created_at, '%Y-%m') as month, COUNT(*) as count
         FROM users
         WHERE created_at >= DATE_SUB(DATE_FORMAT(NOW(), '%Y-%m-01'), INTERVAL 11 MONTH)
         GROUP BY month ORDER BY month ASC`
      ),
      pool.query<MonthlyCountRow[]>(
        `SELECT DATE_FORMAT(created_at, '%Y-%m') as month, COUNT(*) as count
         FROM roles
         WHERE created_at >= DATE_SUB(DATE_FORMAT(NOW(), '%Y-%m-01'), INTERVAL 11 MONTH)
         GROUP BY month ORDER BY month ASC`
      ),
      pool.query<MonthlyCountRow[]>(
        `SELECT DATE_FORMAT(created_at, '%Y-%m') as month, COUNT(*) as count
         FROM cities
         WHERE created_at >= DATE_SUB(DATE_FORMAT(NOW(), '%Y-%m-01'), INTERVAL 11 MONTH)
         GROUP BY month ORDER BY month ASC`
      ),
      pool.query<RoleDistributionRow[]>(
        `SELECT r.slug, r.name, COUNT(ur.user_id) as count
         FROM roles r
         LEFT JOIN user_roles ur ON ur.role_id = r.id
         WHERE r.is_active = 1
         GROUP BY r.id ORDER BY count DESC`
      ),
      pool.query<CityDistributionRow[]>(
        `SELECT c.name as city, c.state, c.code, COUNT(uc.user_id) as count
         FROM cities c
         LEFT JOIN user_cities uc ON uc.city_id = c.id
         WHERE c.is_active = 1
         GROUP BY c.id ORDER BY count DESC LIMIT 6`
      ),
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
      pool.query<CountRow[]>(
        "SELECT COUNT(*) as count FROM users WHERE created_at >= CURDATE()"
      ),
      pool.query<CountRow[]>(
        "SELECT COUNT(*) as count FROM roles WHERE created_at >= CURDATE()"
      ),
      pool.query<CountRow[]>(
        "SELECT COUNT(*) as count FROM cities WHERE created_at >= CURDATE()"
      ),
    ]);

    const monthlyUsers = buildMonthScaffold(12, monthlyUsersRows);
    const monthlyRoles = buildMonthScaffold(12, monthlyRolesRows);
    const monthlyCities = buildMonthScaffold(12, monthlyCitiesRows);

    const currentCount = Number(thisMonthUsers.count) || 0;
    const previousCount = Number(lastMonthUsers.count) || 0;
    const growth =
      previousCount === 0
        ? currentCount > 0
          ? 100
          : 0
        : Math.round(
            ((currentCount - previousCount) / previousCount) * 100
          );

    const addedToday =
      Number(todayUsers.count) +
      Number(todayRoles.count) +
      Number(todayCities.count);

    return NextResponse.json(
      {
        kpis: {
          totalUsers: Number(usersKpi.total) || 0,
          activeUsers: Number(usersKpi.active) || 0,
          totalRoles: Number(rolesKpi.total) || 0,
          activeRoles: Number(rolesKpi.active) || 0,
          totalCities: Number(citiesKpi.total) || 0,
          activeCities: Number(citiesKpi.active) || 0,
          growthRate: growth,
          addedToday,
          addedUsersToday: Number(todayUsers.count) || 0,
          addedRolesToday: Number(todayRoles.count) || 0,
          addedCitiesToday: Number(todayCities.count) || 0,
        },
        monthlyUsers,
        monthlyRoles,
        monthlyCities,
        roleDist,
        cityDist,
        updatedAt: new Date().toISOString(),
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError) {
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    }
    console.error("Analytics error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
