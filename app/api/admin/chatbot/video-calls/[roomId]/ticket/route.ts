import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import pool from "@/lib/db";
import { requirePermission } from "@/lib/auth-guard";
import { respondError } from "@/lib/api-error";
import { HttpError } from "@/lib/http-error";
import { rateLimit } from "@/lib/rate-limit";
import { createChatbotVideoTicket } from "@/lib/chatbot-video-ticket";
import { getChatbotLocationScope } from "@/lib/chatbot-admin";

interface ActiveCallRow extends RowDataPacket {
  room_id: string;
  session_id: number;
}

type RouteContext = { params: Promise<{ roomId: string }> };
const roomIdSchema = z.string().uuid();

export async function POST(request: NextRequest, { params }: RouteContext) {
  const connection = await pool.getConnection();
  try {
    const rl = rateLimit(request, { windowMs: 60_000, max: 30 });
    if (!rl.ok) return rl.response!;
    const actor = await requirePermission(request, ["chatbot.video.view"]);
    const locationScope = await getChatbotLocationScope(actor);
    const { roomId: rawRoomId } = await params;
    const parsedRoomId = roomIdSchema.safeParse(rawRoomId);
    if (!parsedRoomId.success) throw HttpError.notFound("Video call not found.");

    await connection.beginTransaction();
    const locationCondition = locationScope === null
      ? ""
      : locationScope.length ? "AND s.location_slug IN (?)" : "AND 1 = 0";
    const queryParams: Array<string | number | string[]> = locationScope?.length
      ? [parsedRoomId.data, locationScope, actor.userId]
      : [parsedRoomId.data, actor.userId];
    const [calls] = await connection.query<ActiveCallRow[]>(
      `SELECT r.room_id, r.session_id
       FROM chatbot_video_call_rooms r
       JOIN chatbot_sessions s ON s.id = r.session_id
       WHERE r.room_id = ? AND r.status = 'active' AND r.expires_at > UTC_TIMESTAMP()
         AND s.status = 'active' AND s.assigned_agent_id IS NULL
         ${locationCondition}
         AND (s.assigned_cms_user_id IS NULL OR s.assigned_cms_user_id = ?)
       LIMIT 1 FOR UPDATE`,
      queryParams,
    );
    const call = calls[0];
    if (!call) {
      await connection.rollback();
      throw HttpError.notFound("Video call not found or already assigned.");
    }

    const [updated] = await connection.query<ResultSetHeader>(
      `UPDATE chatbot_sessions
       SET assigned_cms_user_id = ?, agent_chat_status = 'active',
           conversation_type = 'agent_chat', last_activity_at = UTC_TIMESTAMP()
       WHERE id = ? AND assigned_agent_id IS NULL
         AND (assigned_cms_user_id IS NULL OR assigned_cms_user_id = ?)`,
      [actor.userId, call.session_id, actor.userId],
    );
    if (updated.affectedRows !== 1) {
      await connection.rollback();
      throw HttpError.conflict("Another agent has accepted this video call.");
    }
    const { ticket, participantId } = createChatbotVideoTicket(
      call.room_id,
      Number(call.session_id),
      actor.username || actor.email || "Urban Cruise agent",
    );
    await connection.commit();
    return NextResponse.json({ ticket, participantId }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (connection) await connection.rollback().catch(() => undefined);
    return respondError(error, "admin/chatbot video call ticket");
  } finally {
    connection.release();
  }
}
