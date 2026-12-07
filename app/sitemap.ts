import type { MetadataRoute } from "next";
import type { RowDataPacket } from "mysql2/promise";
import pool from "@/lib/db";
import { env } from "@/lib/env";

interface SitemapRow extends RowDataPacket {
  page_path: string;
  updated_at: string | Date;
}

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [rows] = await pool.query<SitemapRow[]>(
    `SELECT page_path, updated_at
     FROM seo_pages
     WHERE is_indexable = 1
     ORDER BY updated_at DESC
     LIMIT 5000`
  );

  const base = env.WEBSITE_ORIGIN.replace(/\/$/, "");

  return rows.map((r) => ({
    url: `${base}${r.page_path.startsWith("/") ? "" : "/"}${r.page_path}`,
    lastModified: new Date(r.updated_at),
    changeFrequency: "weekly" as const,
    priority: r.page_path === "/" ? 1.0 : 0.8,
  }));
}
