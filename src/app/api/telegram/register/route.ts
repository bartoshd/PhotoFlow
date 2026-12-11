import { NextResponse } from "next/server";
import { isAuthenticatedAdmin } from "@/lib/server-auth";
import {
  buildDailyDigestHtml,
  getTelegramConfig,
  registerTelegramWebhookAndCommands,
  sendTelegramMessage,
} from "@/lib/telegram";

export const runtime = "nodejs";

export async function GET() {
  const isAdmin = await isAuthenticatedAdmin();
  if (!isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const config = getTelegramConfig();
  return NextResponse.json({
    ok: true,
    hasBotToken: Boolean(config.botToken),
    hasChatId: Boolean(config.chatId),
    hasThreadId: Boolean(config.threadId),
    hasCronSecret: Boolean(config.cronSecret),
    botUsername: config.botUsername || null,
    webhookUrl: `${config.appUrl}/api/telegram/webhook`,
  });
}

export async function POST(request: Request) {
  const isAdmin = await isAuthenticatedAdmin();
  if (!isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { action?: "register" | "test" | "digest" } = {};
  try {
    body = (await request.json()) as { action?: "register" | "test" | "digest" };
  } catch {
    body = {};
  }

  const action = body.action || "register";
  const config = getTelegramConfig();

  if (action === "test") {
    if (!config.configured) {
      return NextResponse.json(
        { ok: false, error: "Додайте TELEGRAM_BOT_TOKEN та TELEGRAM_CHAT_ID у Vercel Env Vars." },
        { status: 400 }
      );
    }
    const sent = await sendTelegramMessage(
      `✅ <b>PhotoFlow підключено до цієї групи!</b>\nБот ігноруватиме сторонні повідомлення для контент-бота та реагуватиме лише на свої команди (/today, /deadlines, /leads, /shoot).`
    );
    if (!sent.ok) {
      return NextResponse.json(
        { ok: false, error: sent.description || "Не вдалося надіслати тестове повідомлення" },
        { status: 502 }
      );
    }
    return NextResponse.json({ ok: true, message: "Тестове повідомлення надіслано в групу." });
  }

  if (action === "digest") {
    if (!config.configured) {
      return NextResponse.json(
        { ok: false, error: "Додайте TELEGRAM_BOT_TOKEN та TELEGRAM_CHAT_ID у Vercel Env Vars." },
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
    return NextResponse.json({ ok: true, message: "Ранковий дайджест надіслано в Telegram." });
  }

  const requestOrigin = new URL(request.url).origin;
  const baseUrl = requestOrigin.includes("localhost") ? config.appUrl : requestOrigin;
  const webhookUrl = `${baseUrl.replace(/\/+$/, "")}/api/telegram/webhook`;

  const reg = await registerTelegramWebhookAndCommands(webhookUrl);
  if (!reg.ok) {
    return NextResponse.json(
      { ok: false, error: reg.description || "Не вдалося зареєструвати webhook" },
      { status: 400 }
    );
  }

  return NextResponse.json({
    ok: true,
    webhookUrl,
    botUsername: reg.botUsername || null,
    message: reg.botUsername
      ? `Webhook підключено (@${reg.botUsername}).`
      : "Webhook та команди бота підключено.",
  });
}
