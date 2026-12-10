import { getHttpErrorDetails } from "@/lib/error-message";
import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import pool from "@/lib/db";
import { requirePermission } from "@/lib/auth-guard";

export async function GET(request: NextRequest) {
  try {
    await requirePermission(request, ["seo.cwv.view"]);
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM seo_core_web_vitals ORDER BY measured_at DESC LIMIT 100`
    );
    return NextResponse.json({ entries: rows });
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError)
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
