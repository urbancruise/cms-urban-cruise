import { getHttpErrorDetails } from "@/lib/error-message";
import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import pool from "@/lib/db";
import { revalidateWebsite } from "@/lib/revalidate";
import { requirePermission } from "@/lib/auth-guard";

interface SchemaRow extends RowDataPacket {
  schema_json: string | object | null;
  is_active: number | boolean;
}

export async function GET(request: NextRequest) {
  try {
    await requirePermission(request, ["seo.schema.view", "seo.audit.view"]);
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
    await requirePermission(request, ["seo.schema.view"]);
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
