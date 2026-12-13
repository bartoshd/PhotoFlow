import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminSession } from "@/lib/server-auth";
import {
  getTelegramConfig,
  registerTelegramWebhookAndCommands,
  runTelegramSchedulerTick,
  sendTelegramMessage,
} from "@/lib/telegram";

export const runtime = "nodejs";

async function resolveStudioTarget(studioId: string) {
  const config = getTelegramConfig();
  const settings = await db.studioSettings.findUnique({
    where: { studioId },
    select: { telegramChatId: true, telegramThreadId: true },
  });
  const chatId =
    settings?.telegramChatId?.trim() ||
    (studioId === "default" ? config.chatId : "");
  const threadId = settings?.telegramChatId?.trim()
    ? settings.telegramThreadId ?? undefined
    : studioId === "default"
      ? config.threadId
      : undefined;
  return { config, chatId, threadId };
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { config, chatId, threadId } = await resolveStudioTarget(session.studioId);
  return NextResponse.json({
    ok: true,
    hasBotToken: Boolean(config.botToken),
    hasChatId: Boolean(chatId),
    hasThreadId: Boolean(threadId),
    hasCronSecret: Boolean(config.cronSecret),
    botUsername: config.botUsername || null,
    webhookUrl: `${config.appUrl}/api/telegram/webhook`,
  });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { action?: "register" | "test" | "digest" } = {};
  try {
    body = (await request.json()) as { action?: "register" | "test" | "digest" };
  } catch {
    body = {};
  }

  const action = body.action || "register";
  const { config, chatId, threadId } = await resolveStudioTarget(session.studioId);

  if (action === "test") {
    if (!config.botToken || !chatId) {
      return NextResponse.json(
        {
          ok: false,
          error: "Вкажіть Telegram Chat ID у налаштуваннях вище та збережіть перед тестом.",
        },
        { status: 400 }
      );
    }
    const sent = await sendTelegramMessage(
      `✅ <b>PhotoFlow (${session.studioName}) підключено до цієї групи!</b>\nБот ігноруватиме сторонні повідомлення та реагуватиме лише на свої команди (/today, /deadlines, /leads, /shoot).`,
      { chatId, threadId }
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
    if (!config.botToken || !chatId) {
      return NextResponse.json(
        {
          ok: false,
          error: "Вкажіть Telegram Chat ID у налаштуваннях вище та збережіть перед тестом.",
        },
        { status: 400 }
      );
    }
    const tick = await runTelegramSchedulerTick({
      forceDigest: true,
      studioId: session.studioId,
    });
    if (!tick.ok) {
      return NextResponse.json(
        { ok: false, error: tick.error || "Не вдалося надіслати дайджест" },
        { status: 502 }
      );
    }
    return NextResponse.json({ ok: true, message: "Дайджест надіслано в Telegram." });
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
