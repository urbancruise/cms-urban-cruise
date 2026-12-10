import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import pool from "@/lib/db";
import { isAdmin, requirePermission } from "@/lib/auth-guard";
import { respondError } from "@/lib/api-error";
import { rateLimit } from "@/lib/rate-limit";
import { getWebsiteBlogCitySlug } from "@/lib/website-blogs";
import { getChatbotLocationScope } from "@/lib/chatbot-admin";

interface AgentRow extends RowDataPacket {
  id: number;
  username: string;
  email: string;
  full_name: string;
  is_active: number;
  open_conversations: number;
}

interface ChatbotAgentRow extends RowDataPacket {
  id: number;
  username: string;
  display_name: string;
  location_slug: string | null;
  status: "active" | "disabled";
}

interface CityRow extends RowDataPacket {
  name: string;
}

export async function GET(request: NextRequest) {
  try {
    const rl = rateLimit(request, { windowMs: 60_000, max: 120 });
    if (!rl.ok) return rl.response!;
    const actor = await requirePermission(request, ["chatbot.chat.view"]);
    const locationScope = await getChatbotLocationScope(actor);
    const canAssignAgentCities = isAdmin(actor);

    const [[rows], [chatbotAgents], [cities]] = await Promise.all([
      pool.query<AgentRow[]>(
        `SELECT u.id, u.username, u.email, u.full_name, u.is_active,
         COUNT(DISTINCT s.id) AS open_conversations
       FROM users u
       JOIN user_roles ur ON ur.user_id = u.id
       JOIN roles r ON r.id = ur.role_id AND r.slug = 'agent' AND r.is_active = 1
       LEFT JOIN chatbot_sessions s
         ON s.assigned_cms_user_id = u.id
         AND s.status = 'active'
         AND s.agent_chat_status IN ('waiting', 'active')
       GROUP BY u.id, u.username, u.email, u.full_name, u.is_active
       ORDER BY u.is_active DESC, u.full_name, u.username`,
      ),
      pool.query<ChatbotAgentRow[]>(
        "SELECT id, username, display_name, location_slug, status FROM chatbot_agents ORDER BY status, display_name, username",
      ),
      pool.query<CityRow[]>(
        "SELECT name FROM cities WHERE is_active = 1 AND LOWER(TRIM(name)) <> 'global' ORDER BY name",
      ),
    ]);
    return NextResponse.json({
      agents: rows.map((row) => ({
        id: row.id,
        username: row.username,
        email: row.email,
        displayName: row.full_name || row.username,
        isActive: Boolean(row.is_active),
        openConversations: Number(row.open_conversations),
      })),
      chatbotAgents: chatbotAgents
        .filter((agent) => locationScope === null || (agent.location_slug !== null && locationScope.includes(agent.location_slug)))
        .map((agent) => ({
          id: Number(agent.id),
          username: agent.username,
          displayName: agent.display_name,
          locationSlug: agent.location_slug,
          isActive: agent.status === "active",
        })),
      locations: [
        ...(locationScope === null ? [{ slug: "global", name: "Global" }] : []),
        ...cities
          .filter((city) => locationScope === null || locationScope.includes(getWebsiteBlogCitySlug(city.name)))
          .map((city) => ({
            slug: getWebsiteBlogCitySlug(city.name),
            name: city.name,
          })),
      ],
      canAssignAgentCities,
    });
  } catch (error) {
    return respondError(error, "admin/chatbot agents");
  }
}
