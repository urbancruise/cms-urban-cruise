import { getHttpErrorDetails } from "@/lib/error-message";
import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { revalidateWebsite } from "@/lib/revalidate";
import { requirePermission } from "@/lib/auth-guard";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission(request, ["seo.schema.view"]);
    const { id } = await params;
    const body = await request.json();
    await pool.query(
      `UPDATE seo_schemas SET schema_type = ?, page_path = ?, schema_json = ?, is_active = ? WHERE id = ?`,
      [
        body.schema_type,
        body.page_path,
        JSON.stringify(body.schema_json),
        body.is_active ? 1 : 0,
        id,
      ]
    );
    await revalidateWebsite({});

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
    await requirePermission(request, ["seo.schema.view"]);
    const { id } = await params;
    await pool.query("DELETE FROM seo_schemas WHERE id = ?", [id]);
    await revalidateWebsite({});

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError)
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
