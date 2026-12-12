import { getHttpErrorDetails } from "@/lib/error-message";
import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import jwt from "jsonwebtoken";
import pool from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { rateLimit } from "@/lib/rate-limit";
import { revalidateWebsite } from "@/lib/revalidate";
import { env } from "@/lib/env";

interface PermissionRow extends RowDataPacket {
  permissions: string | string[] | null;
}

interface SiteVehicleRow extends RowDataPacket {
  id: number;
  vehicle_slug: string;
  meta: string | object | null;
  sections: string | object | null;
  status: string;
  sort_order: number;
  updated_at: string | Date;
}

interface CityNameRow extends RowDataPacket {
  name: string;
}

// ============================================
// Auth helpers
// ============================================
async function requireAuth(request: NextRequest) {
  const token = request.cookies.get("token")?.value;
  if (!token) throw { status: 401, message: "Not authenticated" };

  return jwt.verify(token, env.JWT_SECRET) as {
    userId: number;
    role: string;
    roles?: string[];
    username?: string;
  };
}

async function requireSiteContentAccess(request: NextRequest) {
  const decoded = await requireAuth(request);

  const isAdmin =
    decoded.role === "admin" ||
    (Array.isArray(decoded.roles) && decoded.roles.includes("admin"));
  if (isAdmin) return decoded;

  const [rows] = await pool.query<PermissionRow[]>(
    `SELECT r.permissions
     FROM user_roles ur
     JOIN roles r ON r.id = ur.role_id
     WHERE ur.user_id = ? AND r.is_active = 1`,
    [decoded.userId]
  );

  const permissionSet = new Set<string>();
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
    } catch {
      perms = [];
    }
    perms.forEach((p) => permissionSet.add(p));
  });

  const allowed = [
    "urbancruisewebsite.view",
    "urbancruise.home.view",
    "urbancruise.vehicles.view",
    "urbancruise.services.view",
    "urbancruise.services.jimcorbett.view",
    "urbancruise.services.dodham.view",
    "urbancruise.services.chardham.view",
    "urbancruise.services.pilgrimage.view",
    "urbancruise.services.wedding.view",
    "urbancruise.services.corporate.view",
    "urbancruise.services.vacations.view",
    "urbancruise.services.localtravel.view",
  ];

  if (!allowed.some((p) => permissionSet.has(p))) {
    throw { status: 403, message: "Access denied." };
  }

  return decoded;
}

// ============================================
// GET list or single vehicle
// ============================================
export async function GET(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 120 });
    if (!rl.ok) return rl.response!;

    await requireSiteContentAccess(request);

    const { searchParams } = new URL(request.url);
    const cityId = Number(searchParams.get("city_id"));
    const slug = searchParams.get("slug");

    if (!cityId) {
      return NextResponse.json({ error: "city_id required" }, { status: 400 });
    }

    if (slug) {
      const [rows] = await pool.query<SiteVehicleRow[]>(
        `SELECT * FROM site_vehicle_content WHERE city_id = ? AND vehicle_slug = ?`,
        [cityId, slug]
      );
      const row = rows[0];
      if (!row) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      return NextResponse.json({
        vehicle: {
          ...row,
          meta: typeof row.meta === "string" ? JSON.parse(row.meta) : row.meta,
          sections:
            typeof row.sections === "string" ? JSON.parse(row.sections) : row.sections,
        },
      });
    }

    const [rows] = await pool.query<SiteVehicleRow[]>(
      `SELECT id, vehicle_slug, meta, status, sort_order, updated_at
       FROM site_vehicle_content
       WHERE city_id = ?
       ORDER BY sort_order ASC, vehicle_slug ASC`,
      [cityId]
    );

    const vehicles = rows.map((r) => ({
      ...r,
      meta: typeof r.meta === "string" ? JSON.parse(r.meta) : r.meta,
    }));

    return NextResponse.json({ vehicles });
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError) {
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    }
    console.error("[admin/site-content/vehicles GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// ============================================
// PUT upsert vehicle
// ============================================
export async function PUT(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 60 });
    if (!rl.ok) return rl.response!;

    const decoded = await requireSiteContentAccess(request);
    const body = await request.json();

    const { cityId, vehicleSlug, meta, sections, status, sortOrder } = body;

    if (!cityId || !vehicleSlug || !meta || !sections) {
      return NextResponse.json(
        { error: "cityId, vehicleSlug, meta, sections required" },
        { status: 400 }
      );
    }

    await pool.query(
      `INSERT INTO site_vehicle_content
         (city_id, vehicle_slug, meta, sections, status, sort_order, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         meta = VALUES(meta),
         sections = VALUES(sections),
         status = VALUES(status),
         sort_order = VALUES(sort_order),
         updated_by = VALUES(updated_by)`,
      [
        cityId,
        vehicleSlug,
        JSON.stringify(meta),
        JSON.stringify(sections),
        status || "draft",
        sortOrder ?? 0,
        decoded.userId,
      ]
    );

    const [cityRows] = await pool.query<CityNameRow[]>(
      "SELECT name FROM cities WHERE id = ?",
      [cityId]
    );
    const citySlug = (cityRows[0]?.name || "").toLowerCase();

    // ✅ Fire revalidation
    const paths = [`/${citySlug}/${vehicleSlug}`];
    if (citySlug === "global" && vehicleSlug === "jim-corbett") {
      paths.push("/jim-corbett");
    }
    if (citySlug === "global" && vehicleSlug === "vacations") {
      paths.push("/vacations");
    }
    if (vehicleSlug === "do-dham") {
      paths.push(
        citySlug === "global"
          ? "/do-dham-yatra-package"
          : `/${citySlug}/do-dham-yatra-package`,
      );
    }
    if (vehicleSlug === "char-dham") {
      paths.push(
        citySlug === "global"
          ? "/char-dham-yatra-package"
          : `/${citySlug}/char-dham-yatra-package`,
      );
    }
    if (vehicleSlug === "pilgrimage") {
      paths.push(
        citySlug === "global"
          ? "/pilgrimage-vehicle-rental"
          : citySlug === "mumbai"
            ? `/${citySlug}/pilgrimage-tours-in-mumbai-pilgrimage-bus-rental-in-mumbai`
            : `/${citySlug}/pilgrimage-vehicle-rental`,
      );
    }

    await revalidateWebsite({
      tags: [
        `vehicle:${citySlug}:${vehicleSlug}`,
        `vehicles:${citySlug}`,
      ],
      paths,
    });

    await logActivity({
      actor: {
        userId: decoded.userId,
        userName: decoded.username || `User #${decoded.userId}`,
      },
      action: "update",
      entityType: "profile",
      entityId: cityId,
      entityName: `vehicle:${vehicleSlug}`,
      changes: { cityId, vehicleSlug, status },
      request,
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError) {
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    }
    console.error("[admin/site-content/vehicles PUT]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// ============================================
// DELETE vehicle content
// ============================================
export async function DELETE(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 30 });
    if (!rl.ok) return rl.response!;

    await requireSiteContentAccess(request);

    const { searchParams } = new URL(request.url);
    const cityId = Number(searchParams.get("city_id"));
    const slug = searchParams.get("slug");

    if (!cityId || !slug) {
      return NextResponse.json({ error: "city_id and slug required" }, { status: 400 });
    }

    await pool.query(
      `DELETE FROM site_vehicle_content WHERE city_id = ? AND vehicle_slug = ?`,
      [cityId, slug]
    );

    const [cityRows] = await pool.query<CityNameRow[]>(
      "SELECT name FROM cities WHERE id = ?",
      [cityId]
    );
    const citySlug = (cityRows[0]?.name || "").toLowerCase();
    const paths = [`/${citySlug}/${slug}`];
    if (citySlug === "global" && slug === "jim-corbett") {
      paths.push("/jim-corbett");
    }
    if (citySlug === "global" && slug === "vacations") {
      paths.push("/vacations");
    }
    if (slug === "do-dham") {
      paths.push(
        citySlug === "global"
          ? "/do-dham-yatra-package"
          : `/${citySlug}/do-dham-yatra-package`,
      );
    }
    if (slug === "char-dham") {
      paths.push(
        citySlug === "global"
          ? "/char-dham-yatra-package"
          : `/${citySlug}/char-dham-yatra-package`,
      );
    }
    if (slug === "pilgrimage") {
      paths.push(
        citySlug === "global"
          ? "/pilgrimage-vehicle-rental"
          : citySlug === "mumbai"
            ? `/${citySlug}/pilgrimage-tours-in-mumbai-pilgrimage-bus-rental-in-mumbai`
            : `/${citySlug}/pilgrimage-vehicle-rental`,
      );
    }

    await revalidateWebsite({
      tags: [`vehicle:${citySlug}:${slug}`, `vehicles:${citySlug}`],
      paths,
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const httpError = getHttpErrorDetails(err);
    if (httpError) {
      return NextResponse.json({ error: httpError.message }, { status: httpError.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
