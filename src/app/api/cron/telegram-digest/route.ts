import { NextResponse } from "next/server";
import { isAuthenticatedAdmin } from "@/lib/server-auth";
import {
  buildDailyDigestHtml,
  constantTimeEqual,
  getTelegramConfig,
  sendTelegramMessage,
} from "@/lib/telegram";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const config = getTelegramConfig();
  const authHeader = request.headers.get("authorization") || "";
  const bearerToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length).trim()
    : "";

  const isCronAuthorized =
    Boolean(config.cronSecret) &&
    Boolean(bearerToken) &&
    constantTimeEqual(bearerToken, config.cronSecret);

  const isAdminSession = isCronAuthorized ? false : await isAuthenticatedAdmin();

  if (!isCronAuthorized && !isAdminSession) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!config.configured) {
    return NextResponse.json(
      { ok: false, error: "TELEGRAM_BOT_TOKEN або TELEGRAM_CHAT_ID не налаштовані" },
      { status: 400 }
    );
  }

  const html = await buildDailyDigestHtml();
  const sent = await sendTelegramMessage(html);

  if (!sent.ok) {
    return NextResponse.json(
      { ok: false, error: sent.description || "Не вдалося надіслати дайджест" },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true, messageId: sent.messageId });
}
