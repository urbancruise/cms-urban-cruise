import { NextRequest } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import pool from "@/lib/db";
import { env } from "@/lib/env";

interface ApiKeyRow extends RowDataPacket {
  id: number;
  name: string;
}

const PUBLIC_HEADER = "x-api-key";

const allowedWebsiteOrigins = new Set(
  [env.WEBSITE_ORIGIN, ...env.WEBSITE_ORIGINS.split(",")]
    .map((origin) => origin.trim())
    .filter(Boolean)
    .map((origin) => {
      const url = new URL(origin);
      if (url.pathname !== "/" || url.search || url.hash) {
        throw new Error(
          "[env] WEBSITE_ORIGIN and WEBSITE_ORIGINS must contain origins only."
        );
      }
      return url.origin;
    })
);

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

  if (env.PUBLIC_API_KEY && key === env.PUBLIC_API_KEY) {
    return { ok: true, name: "Configured public key" };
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

export async function requireApiKeyOrWebsiteOrigin(
  request: NextRequest
): Promise<ApiKeyResult> {
  if (
    request.headers.has(PUBLIC_HEADER) ||
    request.headers.has("authorization")
  ) {
    return requireApiKey(request);
  }

  const origin = request.headers.get("origin");
  if (origin && isAllowedWebsiteOrigin(origin)) {
    return { ok: true, name: "Configured website origin" };
  }

  return { ok: false, error: "Missing API key" };
}

function isAllowedWebsiteOrigin(origin: string): boolean {
  try {
    return allowedWebsiteOrigins.has(new URL(origin).origin);
  } catch {
    return false;
  }
}

export function withCors(
  res: Response,
  methods = "GET, OPTIONS",
  headers = "x-api-key, authorization, content-type",
  request?: NextRequest
): Response {
  const origin = request?.headers.get("origin");
  if (origin && isAllowedWebsiteOrigin(origin)) {
    res.headers.set("Access-Control-Allow-Origin", new URL(origin).origin);
  } else if (!request) {
    res.headers.set("Access-Control-Allow-Origin", env.WEBSITE_ORIGIN);
  }
  const vary = res.headers.get("Vary");
  if (!vary?.split(",").some((value) => value.trim().toLowerCase() === "origin")) {
    res.headers.set("Vary", vary ? `${vary}, Origin` : "Origin");
  }
  res.headers.set("Access-Control-Allow-Methods", methods);
  res.headers.set("Access-Control-Allow-Headers", headers);
  return res;
}