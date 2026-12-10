import { getHttpErrorDetails } from "@/lib/error-message";
import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import pool from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { revalidateWebsite } from "@/lib/revalidate";
import { requirePermission } from "@/lib/auth-guard";

interface SettingRow extends RowDataPacket {
  setting_key: string;
  setting_value: string | null;
}

export async function GET(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 120 });
    if (!rl.ok) return rl.response!;

    await requirePermission(request, [
      "seo.settings.view",
      "seo.robots.view",
      "seo.sitemap.view",
      "seo.social.view",
      "seo.gsc.view",
      "seo.ga.view",
    ]);

    const [rows] = await pool.query<SettingRow[]>(
      `SELECT setting_key, setting_value FROM seo_settings`
    );

    const settings: Record<string, string> = {};
    rows.forEach((r) => {
      settings[r.setting_key] = r.setting_value || "";
    });

    return NextResponse.json({ settings });
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError) {
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 30 });
    if (!rl.ok) return rl.response!;

    await requirePermission(request, [
      "seo.settings.view",
      "seo.robots.view",
      "seo.social.view",
      "seo.gsc.view",
      "seo.ga.view",
    ]);
    const body = await request.json();

    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "settings object required" }, { status: 400 });
    }

    const entries = Object.entries(body);
    for (const [key, value] of entries) {
      await pool.query(
        `INSERT INTO seo_settings (setting_key, setting_value)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
        [key, value == null ? "" : String(value)]
      );
    }

    await revalidateWebsite({});

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError) {
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    }
    console.error("[seo/settings PUT]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
