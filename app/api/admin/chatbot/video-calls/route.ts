import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import pool from "@/lib/db";
import { requirePermission } from "@/lib/auth-guard";
import { respondError } from "@/lib/api-error";
import { rateLimit } from "@/lib/rate-limit";
import { getChatbotLocationScope } from "@/lib/chatbot-admin";

interface VideoCallRow extends RowDataPacket {
  room_id: string;
  session_id: number;
  location_slug: string;
  status: "active" | "ended";
  created_at: string;
  assigned_cms_user_id: number | null;
  last_message: string | null;
}

interface ScheduledCallRow extends RowDataPacket {
  session_id: number;
  location_slug: string;
  name: string;
  email: string;
  phone: string;
  scheduled_at: string;
  time_zone: string;
}

export async function GET(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60_000, max: 120 });
    if (!rl.ok) return rl.response!;
    const actor = await requirePermission(request, ["chatbot.video.view"]);
    const locationScope = await getChatbotLocationScope(actor);
    const locationCondition = locationScope === null
      ? ""
      : locationScope.length ? "AND s.location_slug IN (?)" : "AND 1 = 0";
    const queryParams: Array<string | number | string[]> = locationScope?.length
      ? [locationScope, actor.userId]
      : [actor.userId];
    const [[rows], [scheduledRows]] = await Promise.all([
      pool.query<VideoCallRow[]>(
      `SELECT r.room_id, r.session_id, s.location_slug, r.status, r.created_at,
         s.assigned_cms_user_id,
         (SELECT m.body FROM chatbot_messages m
          WHERE m.session_id = r.session_id AND m.message_type IN ('user', 'agent')
            AND m.created_at >= r.created_at
          ORDER BY m.id DESC LIMIT 1) AS last_message
       FROM chatbot_video_call_rooms r
       JOIN chatbot_sessions s ON s.id = r.session_id
       WHERE s.status = 'active'
         AND s.assigned_agent_id IS NULL
         AND r.created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 90 DAY)
         ${locationCondition}
         AND (
           s.assigned_cms_user_id = ?
           OR (
             s.assigned_cms_user_id IS NULL
             AND r.status = 'active'
             AND r.expires_at > UTC_TIMESTAMP()
           )
         )
       ORDER BY (s.assigned_cms_user_id IS NULL) DESC, r.created_at DESC
       LIMIT 100`,
      queryParams,
      ),
      pool.query<ScheduledCallRow[]>(
        `SELECT v.session_id, s.location_slug, v.name, v.email, v.phone, v.scheduled_at, v.time_zone
         FROM chatbot_video_call_requests v
         JOIN chatbot_sessions s ON s.id = v.session_id
         WHERE s.status = 'active' AND s.assigned_agent_id IS NULL
           ${locationCondition}
           AND (s.assigned_cms_user_id IS NULL OR s.assigned_cms_user_id = ?)
           AND v.expires_at > UTC_TIMESTAMP()
         ORDER BY v.scheduled_at ASC
         LIMIT 100`,
        locationScope?.length ? [locationScope, actor.userId] : [actor.userId],
      ),
    ]);
    return NextResponse.json(
      {
        calls: rows.map((row) => ({
          roomId: row.room_id,
          sessionId: Number(row.session_id),
          locationSlug: row.location_slug,
          status: row.assigned_cms_user_id === null ? "waiting" : row.status,
          createdAt: row.created_at,
          lastMessage: row.last_message,
        })),
        scheduledCalls: scheduledRows.map((row) => ({
          sessionId: Number(row.session_id),
          locationSlug: row.location_slug,
          name: row.name,
          email: row.email,
          phone: row.phone,
          scheduledAt: row.scheduled_at,
          timeZone: row.time_zone,
        })),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return respondError(error, "admin/chatbot video calls list");
  }
}
