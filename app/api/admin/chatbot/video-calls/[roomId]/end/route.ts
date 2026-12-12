import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import pool from "@/lib/db";
import { requirePermission } from "@/lib/auth-guard";
import { respondError } from "@/lib/api-error";
import { HttpError } from "@/lib/http-error";
import { rateLimit } from "@/lib/rate-limit";
import { verifyChatbotVideoTicket } from "@/lib/chatbot-video-ticket";
import { getChatbotLocationScope } from "@/lib/chatbot-admin";

interface AccessibleCallRow extends RowDataPacket {
  session_id: number;
}

type RouteContext = { params: Promise<{ roomId: string }> };
const roomIdSchema = z.string().uuid();
const endCallSchema = z.object({ ticket: z.string().min(1) }).strict();

export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const rl = rateLimit(request, { windowMs: 60_000, max: 20 });
    if (!rl.ok) return rl.response!;
    const actor = await requirePermission(request, ["chatbot.video.view"]);
    const locationScope = await getChatbotLocationScope(actor);
    const parsed = endCallSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw HttpError.badRequest("Invalid video-call request.");
    const { roomId: rawRoomId } = await params;
    const parsedRoomId = roomIdSchema.safeParse(rawRoomId);
    if (!parsedRoomId.success) throw HttpError.notFound("Video call not found.");
    const claims = verifyChatbotVideoTicket(parsed.data.ticket, parsedRoomId.data);
    if (!claims) throw HttpError.unauthorized("Invalid video-call ticket.");

    const locationCondition = locationScope === null
      ? ""
      : locationScope.length ? "AND s.location_slug IN (?)" : "AND 1 = 0";
    const queryParams: Array<string | number | string[]> = locationScope?.length
      ? [parsedRoomId.data, locationScope, actor.userId]
      : [parsedRoomId.data, actor.userId];
    const [rows] = await pool.query<AccessibleCallRow[]>(
      `SELECT r.session_id
       FROM chatbot_video_call_rooms r
       JOIN chatbot_sessions s ON s.id = r.session_id
       WHERE r.room_id = ? AND r.created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 90 DAY)
         AND s.status = 'active' AND s.assigned_agent_id IS NULL
         ${locationCondition}
         AND s.assigned_cms_user_id = ?
       LIMIT 1`,
      queryParams,
    );
    if (!rows[0] || Number(rows[0].session_id) !== claims.sessionId) {
      throw HttpError.notFound("Video call not found.");
    }

    await pool.query<ResultSetHeader>(
      `UPDATE chatbot_video_call_rooms
       SET status = 'ended', ended_at = UTC_TIMESTAMP()
       WHERE room_id = ? AND status = 'active'`,
      [parsedRoomId.data],
    );
    const delivered = await publishCallEnded(parsedRoomId.data);
    if (!delivered) {
      return NextResponse.json(
        { error: "Call ended, but the live end notification failed." },
        { status: 503 },
      );
    }
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return respondError(error, "admin/chatbot end video call");
  }
}

async function publishCallEnded(roomId: string) {
  const secret = process.env.CHATBOT_REALTIME_SECRET;
  if (!secret) {
    console.error("[chat-realtime] Set CHATBOT_REALTIME_SECRET to publish video-call events.");
    return false;
  }
  const baseUrl = process.env.CHATBOT_REALTIME_URL || "http://127.0.0.1:8002";
  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/internal/publish`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ kind: "call_ended", roomId }),
      cache: "no-store",
      signal: AbortSignal.timeout(2000),
    });
    if (!response.ok) console.error(`[chat-realtime] Video-call end publish failed with HTTP ${response.status}.`);
    return response.ok;
  } catch (error) {
    console.error("[chat-realtime] Could not publish the video-call end event.", error);
    return false;
  }
}
