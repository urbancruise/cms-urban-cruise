import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { requirePermission } from "@/lib/auth-guard";
import type { RowDataPacket } from "mysql2";

interface ActivityRow extends RowDataPacket {
  id: number;
  user_id: number | null;
  user_name: string | null;
  action: string;
  entity_type: string;
  entity_id: number | null;
  entity_name: string | null;
  changes: unknown;
  ip_address: string | null;
  created_at: string | Date;
}

interface ActivityCountRow extends RowDataPacket {
  total: number | string;
}

function isHttpError(error: unknown): error is { status: number; message: string } {
  return (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof error.status === "number" &&
    "message" in error &&
    typeof error.message === "string"
  );
}

function safeJsonParse(s: string) {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 90 });
    if (!rl.ok) return rl.response!;

    await requirePermission(request, ["activity.view"]);
    const { searchParams } = new URL(request.url);

    const entityType = searchParams.get("entity_type") || "";
    const action = searchParams.get("action") || "";
    const userId = searchParams.get("user_id") || "";
    const search = searchParams.get("search") || "";
    const limit = Math.min(Number(searchParams.get("limit")) || 50, 200);
    const offset = Math.max(Number(searchParams.get("offset")) || 0, 0);

    const where: string[] = ["1=1"];
    const params: (string | number)[] = [];

    if (entityType) {
      where.push("entity_type = ?");
      params.push(entityType);
    }
    if (action) {
      where.push("action = ?");
      params.push(action);
    }
    if (userId) {
      where.push("user_id = ?");
      params.push(Number(userId));
    }
    if (search) {
      where.push("(entity_name LIKE ? OR user_name LIKE ?)");
      const term = `%${search}%`;
      params.push(term, term);
    }

    const whereClause = where.join(" AND ");

    const [rows] = await pool.query<ActivityRow[]>(
      `SELECT id, user_id, user_name, action, entity_type, entity_id,
              entity_name, changes, ip_address, created_at
       FROM activity_log
       WHERE ${whereClause}
       ORDER BY created_at DESC
       LIMIT ${limit} OFFSET ${offset}`,
      params
    );

    const [countRows] = await pool.query<ActivityCountRow[]>(
      `SELECT COUNT(*) as total FROM activity_log WHERE ${whereClause}`,
      params
    );

    const activities = rows.map((row) => ({
      ...row,
      changes:
        typeof row.changes === "string"
          ? safeJsonParse(row.changes)
          : row.changes || null,
    }));

    return NextResponse.json(
      {
        activities,
        total: Number(countRows[0]?.total) || 0,
        limit,
        offset,
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (err) {
    if (isHttpError(err)) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Get activity error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
