import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export interface ChatbotVideoTicketClaims {
  roomId: string;
  sessionId: number;
  participantId: string;
  role: "agent";
  displayName: string;
  expiresAt: number;
}

export function createChatbotVideoTicket(roomId: string, sessionId: number, displayName: string) {
  const secret = process.env.CHATBOT_REALTIME_SECRET;
  if (!secret) throw new Error("Missing CHATBOT_REALTIME_SECRET.");
  const claims: ChatbotVideoTicketClaims = {
    roomId,
    sessionId,
    participantId: randomUUID(),
    role: "agent",
    displayName,
    expiresAt: Math.floor(Date.now() / 1000) + 4 * 60 * 60,
  };
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const signature = createHmac("sha256", secret).update(payload).digest("hex");
  return { ticket: `${payload}.${signature}`, participantId: claims.participantId };
}

export function verifyChatbotVideoTicket(ticket: unknown, roomId: string) {
  const secret = process.env.CHATBOT_REALTIME_SECRET;
  if (!secret || typeof ticket !== "string") return null;
  const [payload, signature, extra] = ticket.split(".");
  if (!payload || !signature || extra || !/^[a-f0-9]{64}$/i.test(signature)) return null;

  const expected = createHmac("sha256", secret).update(payload).digest();
  const actual = Buffer.from(signature, "hex");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;

  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as ChatbotVideoTicketClaims;
    if (
      claims.roomId !== roomId ||
      typeof claims.sessionId !== "number" ||
      !Number.isSafeInteger(claims.sessionId) ||
      typeof claims.participantId !== "string" ||
      claims.role !== "agent" ||
      typeof claims.displayName !== "string" ||
      typeof claims.expiresAt !== "number" ||
      claims.expiresAt <= Math.floor(Date.now() / 1000)
    ) return null;
    return claims;
  } catch {
    return null;
  }
}
