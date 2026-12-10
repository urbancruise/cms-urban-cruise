import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import pool from "@/lib/db";
import { requirePermission } from "@/lib/auth-guard";
import { respondError } from "@/lib/api-error";
import { rateLimit } from "@/lib/rate-limit";
import { logActivity } from "@/lib/activity";
import {
  chatbotFaqInputSchema,
  areActiveChatbotLocations,
  canAccessChatbotLocation,
  getChatbotLocationScope,
  getChatbotActorName,
  getChatbotId,
  normalizeChatbotKeyword,
} from "@/lib/chatbot-admin";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const connection = await pool.getConnection();
  try {
    const rl = rateLimit(request, { windowMs: 60_000, max: 30 });
    if (!rl.ok) return rl.response!;
    const actor = await requirePermission(request, ["chatbot.chat.view"]);
    const faqId = getChatbotId((await params).id);
    if (!faqId) return NextResponse.json({ error: "Invalid FAQ ID." }, { status: 400 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }
    const parsed = chatbotFaqInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid FAQ." }, { status: 400 });
    }
    const locationScope = await getChatbotLocationScope(actor);
    if (!parsed.data.locationSlugs.every((slug) => canAccessChatbotLocation(locationScope, slug))) {
      return NextResponse.json({ error: "You can only manage FAQs for your assigned city." }, { status: 403 });
    }

    const [existingRows] = await connection.query<RowDataPacket[]>(
      "SELECT id, location_slug FROM chatbot_faqs WHERE id = ? LIMIT 1",
      [faqId],
    );
    if (!existingRows[0]) return NextResponse.json({ error: "FAQ not found." }, { status: 404 });
    const [existingLocationRows] = await connection.query<Array<RowDataPacket & { location_slug: string }>>(
      "SELECT location_slug FROM chatbot_faq_locations WHERE faq_id = ?",
      [faqId],
    );
    const existingLocationSlugs = existingLocationRows.length
      ? existingLocationRows.map((row) => row.location_slug)
      : [String(existingRows[0].location_slug)];
    if (!existingLocationSlugs.every((slug) => canAccessChatbotLocation(locationScope, slug))) {
      return NextResponse.json({ error: "You can only manage FAQs for your assigned city." }, { status: 403 });
    }

    const [categories] = await connection.query<RowDataPacket[]>(
      "SELECT id, status FROM faq_categories WHERE id = ? LIMIT 1",
      [parsed.data.categoryId],
    );
    if (!categories[0]) return NextResponse.json({ error: "FAQ category not found." }, { status: 404 });
    if (parsed.data.status === "published" && categories[0].status !== "published") {
      return NextResponse.json({ error: "Publish the category before publishing its FAQs." }, { status: 400 });
    }
    if (!await areActiveChatbotLocations(parsed.data.locationSlugs)) {
      return NextResponse.json({ error: "Select an active city for this FAQ." }, { status: 400 });
    }

    await connection.beginTransaction();
    try {
      const [result] = await connection.query<ResultSetHeader>(
        `UPDATE chatbot_faqs
         SET category_id = ?, location_slug = ?, language_code = ?, question = ?, answer = ?, status = ?,
             needs_approval = ?, published_at = IF(? = 'published', COALESCE(published_at, UTC_TIMESTAMP()), NULL)
         WHERE id = ?`,
        [
          parsed.data.categoryId,
          parsed.data.locationSlugs[0],
          parsed.data.languageCode,
          parsed.data.question,
          parsed.data.answer || null,
          parsed.data.status,
          parsed.data.status !== "published",
          parsed.data.status,
          faqId,
        ],
      );
      await replaceLocations(connection, faqId, parsed.data.locationSlugs);
      await replaceKeywords(connection, faqId, parsed.data.keywords);
      await connection.commit();
      await logActivity({
        actor: { userId: actor.userId, userName: getChatbotActorName(actor) },
        action: "update",
        entityType: "chatbot_faq",
        entityId: faqId,
        entityName: parsed.data.question,
        changes: {
          status: parsed.data.status,
          languageCode: parsed.data.languageCode,
          locationSlugs: parsed.data.locationSlugs,
        },
        request,
      });
      return NextResponse.json({ success: true, id: faqId, changed: result.affectedRows > 0 });
    } catch (error) {
      await connection.rollback();
      throw error;
    }
  } catch (error) {
    return respondError(error, "admin/chatbot/faqs update");
  } finally {
    connection.release();
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const connection = await pool.getConnection();
  try {
    const rl = rateLimit(request, { windowMs: 60_000, max: 30 });
    if (!rl.ok) return rl.response!;
    const actor = await requirePermission(request, ["chatbot.chat.view"]);
    const faqId = getChatbotId((await params).id);
    if (!faqId) return NextResponse.json({ error: "Invalid FAQ ID." }, { status: 400 });
    const locationScope = await getChatbotLocationScope(actor);

    await connection.beginTransaction();
    try {
      const [faqRows] = await connection.query<Array<RowDataPacket & {
        id: number;
        location_slug: string;
        question: string;
        status: "draft" | "published" | "archived";
      }>>(
        "SELECT id, location_slug, question, status FROM chatbot_faqs WHERE id = ? FOR UPDATE",
        [faqId],
      );
      const faq = faqRows[0];
      if (!faq) {
        await connection.rollback();
        return NextResponse.json({ error: "FAQ not found." }, { status: 404 });
      }

      const [locationRows] = await connection.query<Array<RowDataPacket & { location_slug: string }>>(
        "SELECT location_slug FROM chatbot_faq_locations WHERE faq_id = ? FOR UPDATE",
        [faqId],
      );
      const locationSlugs = locationRows.length
        ? locationRows.map((row) => row.location_slug)
        : [faq.location_slug];
      if (!locationSlugs.every((slug) => canAccessChatbotLocation(locationScope, slug))) {
        await connection.rollback();
        return NextResponse.json({ error: "You can only manage FAQs for your assigned city." }, { status: 403 });
      }

      const [result] = await connection.query<ResultSetHeader>(
        "DELETE FROM chatbot_faqs WHERE id = ?",
        [faqId],
      );
      if (!result.affectedRows) {
        await connection.rollback();
        return NextResponse.json({ error: "FAQ not found." }, { status: 404 });
      }
      await connection.commit();
      await logActivity({
        actor: { userId: actor.userId, userName: getChatbotActorName(actor) },
        action: "delete",
        entityType: "chatbot_faq",
        entityId: faqId,
        entityName: faq.question,
        changes: { status: faq.status, locationSlugs },
        request,
      });
      return NextResponse.json({ success: true });
    } catch (error) {
      await connection.rollback();
      throw error;
    }
  } catch (error) {
    return respondError(error, "admin/chatbot/faqs delete");
  } finally {
    connection.release();
  }
}

async function replaceLocations(
  connection: import("mysql2/promise").PoolConnection,
  faqId: number,
  locationSlugs: string[],
) {
  await connection.query("DELETE FROM chatbot_faq_locations WHERE faq_id = ?", [faqId]);
  await connection.query(
    "INSERT INTO chatbot_faq_locations (faq_id, location_slug) VALUES ?",
    [locationSlugs.map((locationSlug) => [faqId, locationSlug])],
  );
}

async function replaceKeywords(
  connection: import("mysql2/promise").PoolConnection,
  faqId: number,
  keywords: string[],
) {
  const unique = new Map<string, string>();
  keywords.forEach((keyword) => {
    const normalized = normalizeChatbotKeyword(keyword);
    if (normalized) unique.set(normalized, keyword.trim());
  });
  await connection.query("DELETE FROM faq_keywords WHERE faq_id = ?", [faqId]);
  if (unique.size === 0) return;
  const values = Array.from(unique, ([normalized, keyword]) => [faqId, keyword, normalized]);
  await connection.query(
    "INSERT INTO faq_keywords (faq_id, keyword, normalized_keyword) VALUES ?",
    [values],
  );
}
