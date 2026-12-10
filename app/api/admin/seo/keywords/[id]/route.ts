import { getHttpErrorDetails } from "@/lib/error-message";
import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { requirePermission } from "@/lib/auth-guard";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission(request, ["seo.keywords.view"]);
    const { id } = await params;
    const body = await request.json();

    const fields: string[] = [];
    const values: unknown[] = [];
    const allowed = [
      "keyword",
      "keyword_type",
      "search_volume",
      "difficulty",
      "current_rank",
      "target_rank",
      "page_path",
      "city_id",
      "is_tracked",
    ];
    for (const key of allowed) {
      if (key in body) {
        fields.push(`${key} = ?`);
        values.push(key === "is_tracked" ? (body[key] ? 1 : 0) : body[key]);
      }
    }
    if (fields.length === 0)
      return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
    values.push(id);
    await pool.query(`UPDATE seo_keywords SET ${fields.join(", ")} WHERE id = ?`, values);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError)
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission(request, ["seo.keywords.view"]);
    const { id } = await params;
    await pool.query("DELETE FROM seo_keywords WHERE id = ?", [id]);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError)
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
