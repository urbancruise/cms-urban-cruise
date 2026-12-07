import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import pool from "@/lib/db";
import { requireApiKey, withCors } from "@/lib/public-auth";
import { rateLimit } from "@/lib/rate-limit";

interface CityRow extends RowDataPacket {
  id: number;
  name: string;
  state: string | null;
  code: string | null;
}

interface VehicleRow extends RowDataPacket {
  vehicle_slug: string;
  meta: string | object | null;
  sections?: string | object | null;
  sort_order?: number;
  updated_at: string | Date;
}

export async function OPTIONS() {
  return withCors(new NextResponse(null, { status: 204 }));
}

export async function GET(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60000, max: 300 });
    if (!rl.ok) return rl.response!;

    const auth = await requireApiKey(request);
    if (!auth.ok) {
      return withCors(NextResponse.json({ error: auth.error }, { status: 401 }));
    }

    const { searchParams } = new URL(request.url);
    const citySlug = (searchParams.get("city") || "").trim().toLowerCase();
    const vehicleSlug = (searchParams.get("slug") || "").trim().toLowerCase();

    if (!citySlug) {
      return withCors(
        NextResponse.json({ error: "Query param 'city' is required" }, { status: 400 })
      );
    }

    // ============================================================
    // Find city
    // ============================================================
    const [cityRows] = await pool.query<CityRow[]>(
      `SELECT id, name, state, code
       FROM cities
       WHERE LOWER(name) = ? AND is_active = 1
       LIMIT 1`,
      [citySlug]
    );

    const city = cityRows[0];
    if (!city) {
      return withCors(
        NextResponse.json({ error: `City '${citySlug}' not found` }, { status: 404 })
      );
    }

    // ============================================================
    // DETAIL VIEW: single vehicle
    // ============================================================
    if (vehicleSlug) {
      const [rows] = await pool.query<VehicleRow[]>(
        `SELECT vehicle_slug, meta, sections, updated_at
         FROM site_vehicle_content
         WHERE city_id = ? AND vehicle_slug = ? AND status = 'published'
         LIMIT 1`,
        [city.id, vehicleSlug]
      );

      const vehicle = rows[0];
      if (!vehicle) {
        return withCors(
          NextResponse.json({ error: "Vehicle not found" }, { status: 404 })
        );
      }

      const sections =
        typeof vehicle.sections === "string"
          ? JSON.parse(vehicle.sections)
          : vehicle.sections;
      const hiddenSectionByVehicle: Record<string, string> = {
        "mercedes-sprinter": "occasion",
        "luxury-vans": "discover",
        "maharaja-tempo-traveller": "occasion",
        "volvo-bus": "occasion",
        "bharat-benz-bus": "occasion",
        "bus-with-washroom": "occasion",
        "sleeper-bus": "occasion",
      };
      const hiddenSection = hiddenSectionByVehicle[vehicle.vehicle_slug];
      const publicSections =
        hiddenSection &&
        sections !== null &&
        typeof sections === "object" &&
        !Array.isArray(sections)
          ? Object.fromEntries(
              Object.entries(sections).filter(([key]) => key !== hiddenSection)
            )
          : sections;

      return withCors(
        NextResponse.json(
          {
            city: { slug: citySlug, name: city.name },
            vehicle: {
              slug: vehicle.vehicle_slug,
              meta:
                typeof vehicle.meta === "string"
                  ? JSON.parse(vehicle.meta)
                  : vehicle.meta,
              sections: publicSections,
            },
            updatedAt: vehicle.updated_at,
          },
          {
            headers: { "Cache-Control": "no-store" },
          }
        )
      );
    }

    // ============================================================
    // LIST VIEW: all vehicles for city
    // ============================================================
    const [rows] = await pool.query<VehicleRow[]>(
      `SELECT vehicle_slug, meta, sort_order, updated_at
       FROM site_vehicle_content
       WHERE city_id = ? AND status = 'published'
       ORDER BY sort_order ASC, vehicle_slug ASC`,
      [city.id]
    );

    const vehicles = rows
      .filter((r) => r.vehicle_slug !== "local-travel")
      .map((r) => ({
        slug: r.vehicle_slug,
        ...(typeof r.meta === "string" ? JSON.parse(r.meta) : r.meta),
        updatedAt: r.updated_at,
      }));

    return withCors(
      NextResponse.json(
        {
          city: { slug: citySlug, name: city.name },
          vehicles,
        },
        {
          headers: { "Cache-Control": "no-store" },
        }
      )
    );
  } catch (err: unknown) {
    console.error("[public/vehicles] error:", err);
    return withCors(
      NextResponse.json({ error: "Internal server error" }, { status: 500 })
    );
  }
}
