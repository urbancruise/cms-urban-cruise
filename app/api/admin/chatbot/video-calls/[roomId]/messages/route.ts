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

interface RoomMessageRow extends RowDataPacket {
  id: number;
  message_type: "user" | "agent";
  body: string;
  created_at: string;
}

interface AccessibleCallRow extends RowDataPacket {
  session_id: number;
}

type RouteContext = { params: Promise<{ roomId: string }> };
const roomIdSchema = z.string().uuid();
const messageSchema = z.object({
  ticket: z.string().min(1),
  text: z.string().trim().min(1).max(1000),
}).strict();

export async function GET(request: NextRequest, { params }: RouteContext) {
  try {
    const rl = rateLimit(request, { windowMs: 60_000, max: 120 });
    if (!rl.ok) return rl.response!;
    const actor = await requirePermission(request, ["chatbot.video.view"]);
    const locationScope = await getChatbotLocationScope(actor);
    const { roomId: rawRoomId } = await params;
    const parsedRoomId = roomIdSchema.safeParse(rawRoomId);
    if (!parsedRoomId.success) throw HttpError.notFound("Video call not found.");
    const sessionId = await findAccessibleCall(parsedRoomId.data, actor.userId, false, locationScope);
    if (sessionId === null) throw HttpError.notFound("Video call not found.");
    const [messages] = await pool.query<RoomMessageRow[]>(
      `SELECT m.id, m.message_type, m.body, m.created_at
       FROM chatbot_messages m
       JOIN chatbot_video_call_rooms r ON r.session_id = m.session_id
       WHERE r.room_id = ? AND m.session_id = ?
         AND m.message_type IN ('user', 'agent')
         AND m.created_at >= r.created_at
         AND m.created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 90 DAY)
       ORDER BY m.id`,
      [parsedRoomId.data, sessionId],
    );
    return NextResponse.json(
      {
        messages: messages.map((message) => ({
          id: String(message.id),
          author: message.message_type,
          text: message.body,
          createdAt: message.created_at,
        })),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return respondError(error, "admin/chatbot video call transcript");
  }
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const rl = rateLimit(request, { windowMs: 60_000, max: 60 });
    if (!rl.ok) return rl.response!;
    const actor = await requirePermission(request, ["chatbot.video.view"]);
    const locationScope = await getChatbotLocationScope(actor);
    const parsed = messageSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw HttpError.badRequest("Invalid video-call message.");
    const { roomId: rawRoomId } = await params;
    const parsedRoomId = roomIdSchema.safeParse(rawRoomId);
    if (!parsedRoomId.success) throw HttpError.notFound("Video call not found.");
    const claims = verifyChatbotVideoTicket(parsed.data.ticket, parsedRoomId.data);
    if (!claims) throw HttpError.unauthorized("Invalid video-call ticket.");

    const sessionId = await findAccessibleCall(parsedRoomId.data, actor.userId, true, locationScope);
    if (sessionId === null || sessionId !== claims.sessionId) throw HttpError.notFound("Video call not found.");
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO chatbot_messages (session_id, message_type, body)
       VALUES (?, 'agent', ?)`,
      [sessionId, parsed.data.text],
    );
    const message = {
      id: String(result.insertId),
      author: "agent" as const,
      text: parsed.data.text,
      createdAt: new Date().toISOString(),
    };
    const delivered = await publishCallChat(parsedRoomId.data, message);
    if (!delivered) {
      return NextResponse.json(
        { error: "Message saved, but live delivery failed. Please reconnect to the call." },
        { status: 503 },
      );
    }
    return NextResponse.json({ message }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return respondError(error, "admin/chatbot video call message");
  }
}

async function findAccessibleCall(
  roomId: string,
  userId: number,
  requireActive: boolean,
  locationScope: string[] | null,
) {
  const locationCondition = locationScope === null
    ? ""
    : locationScope.length ? "AND s.location_slug IN (?)" : "AND 1 = 0";
  const params: Array<string | number | string[]> = [roomId];
  if (locationScope?.length) params.push(locationScope);
  params.push(userId);
  const [rows] = await pool.query<AccessibleCallRow[]>(
    `SELECT r.session_id
     FROM chatbot_video_call_rooms r
     JOIN chatbot_sessions s ON s.id = r.session_id
     WHERE r.room_id = ? AND r.created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 90 DAY)
       AND s.status = 'active' AND s.assigned_agent_id IS NULL
       ${locationCondition}
       AND s.assigned_cms_user_id = ?
       ${requireActive ? "AND r.status = 'active' AND r.expires_at > UTC_TIMESTAMP()" : ""}
     LIMIT 1`,
    params,
  );
  return rows[0] ? Number(rows[0].session_id) : null;
}

async function publishCallChat(
  roomId: string,
  message: { id: string; author: "agent"; text: string; createdAt: string },
) {
  const secret = process.env.CHATBOT_REALTIME_SECRET;
  if (!secret) {
    console.error("[chat-realtime] Set CHATBOT_REALTIME_SECRET to publish video-call messages.");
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
      body: JSON.stringify({ kind: "call_chat", payload: { roomId, message } }),
      cache: "no-store",
      signal: AbortSignal.timeout(2000),
    });
    if (!response.ok) console.error(`[chat-realtime] Video-call message publish failed with HTTP ${response.status}.`);
    return response.ok;
  } catch (error) {
    console.error("[chat-realtime] Could not publish the video-call message.", error);
    return false;
  }
}
