import { NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import pool from "@/lib/db";

interface ApiKeyRow extends RowDataPacket {
  id: number;
  name: string;
}

const PUBLIC_HEADER = "x-api-key";

export type ApiKeyResult =
  | { ok: true; name: string }
  | { ok: false; error: string };

// ============================================================
// CORS wrapper for public API responses
// ============================================================

export async function requireApiKey(request: NextRequest): Promise<ApiKeyResult> {
  const headerKey = request.headers.get(PUBLIC_HEADER);
  const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const key = headerKey || bearer;

  if (!key) {
    return { ok: false, error: "Missing API key" };
  }

  try {
    const [rows] = await pool.query<ApiKeyRow[]>(
      `SELECT id, name FROM api_keys
       WHERE api_key = ? AND is_active = 1
       LIMIT 1`,
      [key]
    );

    console.log("[public-auth] DB rows found:", rows.length);

    const record = rows[0];
    if (!record) {
      return { ok: false, error: "Invalid API key" };
    }

    pool
      .query(`UPDATE api_keys SET last_used_at = NOW() WHERE id = ?`, [record.id])
      .catch(() => {});

    return { ok: true, name: record.name };
  } catch (err) {
    console.error("[public-auth] DB error:", err);
    return { ok: false, error: "Auth unavailable" };
  }
}

export function withCors(
  res: Response,
  methods = "GET, OPTIONS",
  headers = "x-api-key, authorization, content-type"
): Response {
  res.headers.set(
    "Access-Control-Allow-Origin",
    process.env.WEBSITE_ORIGIN || "*"
  );
  res.headers.set("Access-Control-Allow-Methods", methods);
  res.headers.set("Access-Control-Allow-Headers", headers);
  return res;
}