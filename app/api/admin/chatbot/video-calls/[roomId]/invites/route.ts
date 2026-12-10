import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import pool from "@/lib/db";
import { env } from "@/lib/env";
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
const inviteSchema = z.object({ ticket: z.string().min(1) }).strict();

export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const rl = rateLimit(request, { windowMs: 60_000, max: 20 });
    if (!rl.ok) return rl.response!;
    const actor = await requirePermission(request, ["chatbot.video.view"]);
    const locationScope = await getChatbotLocationScope(actor);
    const parsed = inviteSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw HttpError.badRequest("Invalid video-call invite request.");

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
    const [calls] = await pool.query<AccessibleCallRow[]>(
      `SELECT r.session_id
       FROM chatbot_video_call_rooms r
       JOIN chatbot_sessions s ON s.id = r.session_id
       WHERE r.room_id = ? AND r.status = 'active' AND r.expires_at > UTC_TIMESTAMP()
         AND r.created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 90 DAY)
         AND s.status = 'active' AND s.assigned_agent_id IS NULL
         ${locationCondition}
         AND s.assigned_cms_user_id = ?
       LIMIT 1`,
      queryParams,
    );
    if (!calls[0] || Number(calls[0].session_id) !== claims.sessionId) {
      throw HttpError.notFound("Video call not found.");
    }

    const inviteToken = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(inviteToken).digest("hex");
    const connection = await pool.getConnection();
    let transactionStarted = false;
    try {
      await connection.beginTransaction();
      transactionStarted = true;
      const [extendedRooms] = await connection.query<ResultSetHeader>(
        `UPDATE chatbot_video_call_rooms
         SET expires_at = GREATEST(expires_at, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 DAY))
         WHERE room_id = ? AND status = 'active' AND expires_at > UTC_TIMESTAMP()`,
        [parsedRoomId.data],
      );
      if (extendedRooms.affectedRows !== 1) {
        throw HttpError.notFound("Video call not found.");
      }

      const [result] = await connection.query<ResultSetHeader>(
        `INSERT INTO chatbot_video_call_invites (token_hash, room_id, expires_at)
         VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 DAY))`,
        [tokenHash, parsedRoomId.data],
      );
      if (result.affectedRows !== 1) {
        throw HttpError.notFound("Video call not found.");
      }
      await connection.commit();
      transactionStarted = false;
    } catch (error) {
      if (transactionStarted) await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    const inviteUrl = new URL(`/video-call/invite/${inviteToken}`, env.WEBSITE_ORIGIN).toString();
    return NextResponse.json({ inviteUrl }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return respondError(error, "admin/chatbot video call invite");
  }
}
