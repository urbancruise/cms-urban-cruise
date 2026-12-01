import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import pool from "@/lib/db";
import { isAdmin, requirePermission } from "@/lib/auth-guard";
import { respondError } from "@/lib/api-error";
import { rateLimit } from "@/lib/rate-limit";
import { getChatbotActorName, getChatbotId, isActiveChatbotLocation } from "@/lib/chatbot-admin";
import { logActivity } from "@/lib/activity";

const assignmentSchema = z.object({
  locationSlug: z.string().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).nullable(),
}).strict();

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const rl = rateLimit(request, { windowMs: 60_000, max: 30 });
    if (!rl.ok) return rl.response!;
    const actor = await requirePermission(request, ["chatbot.manage"]);
    if (!isAdmin(actor)) {
      return NextResponse.json({ error: "Only administrators can assign chatbot agent cities." }, { status: 403 });
    }
    const agentId = getChatbotId((await params).id);
    if (!agentId) return NextResponse.json({ error: "Invalid agent ID." }, { status: 400 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }
    const parsed = assignmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid city assignment." }, { status: 400 });
    }
    if (parsed.data.locationSlug && !await isActiveChatbotLocation(parsed.data.locationSlug)) {
      return NextResponse.json({ error: "Select an active city for this agent." }, { status: 400 });
    }

    const [existing] = await pool.query<Array<RowDataPacket & { id: number; username: string }>>(
      "SELECT id, username FROM chatbot_agents WHERE id = ? LIMIT 1",
      [agentId],
    );
    if (!existing[0]) return NextResponse.json({ error: "Chatbot agent not found." }, { status: 404 });

    await pool.query(
      "UPDATE chatbot_agents SET location_slug = ? WHERE id = ?",
      [parsed.data.locationSlug, agentId],
    );
    await logActivity({
      actor: { userId: actor.userId, userName: getChatbotActorName(actor) },
      action: "update",
      entityType: "chatbot_agent",
      entityId: agentId,
      entityName: existing[0].username,
      changes: { locationSlug: parsed.data.locationSlug },
      request,
    });

    return NextResponse.json({ success: true, id: agentId, locationSlug: parsed.data.locationSlug });
  } catch (error) {
    return respondError(error, "admin/chatbot agent city assignment");
  }
}
