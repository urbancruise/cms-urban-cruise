import { getHttpErrorDetails } from "@/lib/error-message";
import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import jwt from "jsonwebtoken";
import pool from "@/lib/db";
import { revalidateWebsite } from "@/lib/revalidate";

interface PermissionRow extends RowDataPacket {
  permissions: string | string[] | null;
}

interface SchemaRow extends RowDataPacket {
  schema_json: string | object | null;
  is_active: number | boolean;
}

async function requireAuth(request: NextRequest) {
  const token = request.cookies.get("token")?.value;
  if (!token) throw { status: 401, message: "Not authenticated" };
  return jwt.verify(token, process.env.JWT_SECRET || "fallback_secret") as {
    userId: number;
    role: string;
    roles?: string[];
  };
}

async function requireSeoAccess(request: NextRequest) {
  const decoded = await requireAuth(request);
  const isAdmin =
    decoded.role === "admin" ||
    (Array.isArray(decoded.roles) && decoded.roles.includes("admin"));
  if (isAdmin) return decoded;
  const [rows] = await pool.query<PermissionRow[]>(
    `SELECT r.permissions FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = ? AND r.is_active = 1`,
    [decoded.userId]
  );
  const set = new Set<string>();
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
    } catch {}
    perms.forEach((p) => set.add(p));
  });
  if (![...set].some((p) => p.startsWith("seo.")))
    throw { status: 403, message: "Access denied." };
  return decoded;
}

export async function GET(request: NextRequest) {
  try {
    await requireSeoAccess(request);
    const [rows] = await pool.query<SchemaRow[]>(
      `SELECT * FROM seo_schemas ORDER BY schema_type, page_path`
    );
    const schemas = rows.map((r) => ({
      ...r,
      schema_json:
        typeof r.schema_json === "string" ? JSON.parse(r.schema_json) : r.schema_json,
      is_active: Boolean(r.is_active),
    }));
    return NextResponse.json({ schemas });
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError)
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireSeoAccess(request);
    const body = await request.json();
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO seo_schemas (city_id, page_path, schema_type, schema_json, is_active) VALUES (?, ?, ?, ?, ?)`,
      [
        body.city_id || null,
        body.page_path || null,
        body.schema_type,
        JSON.stringify(body.schema_json),
        body.is_active ? 1 : 0,
      ]
    );
    await revalidateWebsite({});

    return NextResponse.json(
      { success: true, id: result.insertId },
      { status: 201 }
    );
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError)
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
