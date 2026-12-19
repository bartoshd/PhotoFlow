import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { parseScatteredCrmText } from "@/lib/crm-text-parser";
import { db } from "@/lib/db";
import { pushClientToGoogleSheets } from "@/lib/google-sheets";
import { resolveClientAvatarUrl } from "@/lib/social-avatar";
import { getStudioDayBounds, getStudioTimezone } from "@/lib/studio-timezone";
import { formatDateTimeUk, formatDateUk, formatMoney } from "@/lib/utils";
import {
  answerTelegramCallbackQuery,
  editTelegramMessage,
  escapeTelegramHtml,
  extractCommandForBot,
  formatQuickAddDraftHtml,
  formatQuickAddLeadHtml,
  getTelegramConfig,
  getZonedClock,
  isAllowedTelegramThread,
  isAuthorizedAdminUser,
  isAuthorizedTelegramChat,
  isMessageAddressedToBot,
  parseQuickAddDraftFromMessageText,
  parseQuickAddLeadFromMessageText,
  parseQuickAddShootText,
  resolveOwnBotUsername,
  sendTelegramMessage,
  transcribeTelegramVoice,
  verifyTelegramWebhookSecret,
  type TelegramMessage,
  type TelegramUpdate,
} from "@/lib/telegram";

export const runtime = "nodejs";

async function resolveTelegramStudio(
  chatId: number,
  chatType: string,
  threadId: number | undefined,
  fromUserId: number | undefined
): Promise<{ studioId: string; matchedByDb: boolean } | null> {
  const config = getTelegramConfig();

  if (chatType === "private") {
    if (config.adminIds.length > 0 && isAuthorizedAdminUser(fromUserId)) {
      return { studioId: "default", matchedByDb: false };
    }
    return null;
  }

  const dbMatches = await db.studioSettings.findMany({
    where: {
      telegramChatId: String(chatId),
      studio: { status: "APPROVED" },
    },
    select: { studioId: true, telegramThreadId: true },
  });

  const exactThread = dbMatches.find(
    (m) => m.telegramThreadId !== null && m.telegramThreadId === threadId
  );
  if (exactThread) {
    return { studioId: exactThread.studioId, matchedByDb: true };
  }
  const wholeGroup = dbMatches.find((m) => m.telegramThreadId === null);
  if (wholeGroup) {
    return { studioId: wholeGroup.studioId, matchedByDb: true };
  }

  if (
    isAuthorizedTelegramChat(chatId) &&
    isAuthorizedAdminUser(fromUserId) &&
    (!config.threadId || threadId === config.threadId)
  ) {
    return { studioId: "default", matchedByDb: false };
  }

  return null;
}

function isUserAllowedInChat(message: TelegramMessage): boolean {
  const config = getTelegramConfig();
  if (!isAuthorizedAdminUser(message.from?.id)) {
    return false;
  }
  if (isAuthorizedTelegramChat(message.chat.id)) {
    return true;
  }
  if (
    message.chat.type === "private" &&
    config.adminIds.length > 0 &&
    isAuthorizedAdminUser(message.from?.id)
  ) {
    return true;
  }
  return false;
}

async function handleQuickAddPreview(
  message: TelegramMessage,
  rawText: string
): Promise<void> {
  const cleaned = rawText.trim();
  if (!cleaned) {
    await sendTelegramMessage(
      `📝 Вкажіть параметри зйомки після команди.\nПриклад:\n<code>/shoot П’ятниця 14:00 портрет з Оленою в Кельні, 300 EUR</code>`,
      {
        chatId: message.chat.id,
        threadId: message.message_thread_id,
        replyToMessageId: message.message_id,
      }
    );
    return;
  }

  const draft = await parseQuickAddShootText(cleaned);
  await sendTelegramMessage(formatQuickAddDraftHtml(draft), {
    chatId: message.chat.id,
    threadId: message.message_thread_id,
    replyToMessageId: message.message_id,
    replyMarkup: {
      inline_keyboard: [
        [
          { text: "✅ Створити зйомку", callback_data: "qa:confirm" },
          { text: "❌ Скасувати", callback_data: "qa:cancel" },
        ],
      ],
    },
  });
}

async function handleCallbackQuery(update: TelegramUpdate): Promise<void> {
  const cb = update.callback_query;
  if (!cb || !cb.message) return;

  const config = getTelegramConfig();
  const ctx = await resolveTelegramStudio(
    cb.message.chat.id,
    cb.message.chat.type,
    cb.message.message_thread_id,
    cb.from?.id
  );

  if (!ctx) {
    await answerTelegramCallbackQuery(cb.id, "Недостатньо прав або інша гілка", true);
    return;
  }
  const studioId = ctx.studioId;

  if (cb.data === "qa:cancel" || cb.data === "ld:cancel") {
    await editTelegramMessage(
      cb.message.chat.id,
      cb.message.message_id,
      cb.data === "ld:cancel"
        ? "❌ Створення ліда скасовано."
        : "❌ Створення зйомки скасовано.",
      { inline_keyboard: [] }
    );
    await answerTelegramCallbackQuery(cb.id, "Скасовано");
    return;
  }

  if (cb.data === "dg:leads") {
    const leads = await db.lead.findMany({
      where: {
        studioId,
        status: { in: ["NEW", "PRICE_SENT", "SCHEDULING", "AWAITING_DEPOSIT"] },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { client: { select: { name: true } } },
    });
    const msg =
      leads.length === 0
        ? `📭 <b>Активних лідів зараз немає.</b>`
        : [
            `⚡ <b>Активні ліди (${leads.length}):</b>`,
            ...leads.map((l) => {
              const priceLabel = l.estimatedPrice
                ? ` · ${formatMoney(Number(l.estimatedPrice), l.currency)}`
                : "";
              const clientLabel = l.client?.name ? ` (${l.client.name})` : "";
              return `• <b>${escapeTelegramHtml(l.title)}</b>${escapeTelegramHtml(clientLabel)}${escapeTelegramHtml(priceLabel)}`;
            }),
            `<a href="${config.appUrl}/leads">Відкрити воронку лідів →</a>`,
          ].join("\n");
    await sendTelegramMessage(msg, {
      chatId: cb.message.chat.id,
      threadId: cb.message.message_thread_id,
    });
    await answerTelegramCallbackQuery(cb.id, "Готово");
    return;
  }

  if (cb.data === "dg:deadlines") {
    const tz = await getStudioTimezone(studioId);
    const { start } = getStudioDayBounds(tz);
    const shoots = await db.shoot.findMany({
      where: {
        studioId,
        deliveryDeadline: { not: null },
        status: { notIn: ["DELIVERED", "CANCELLED"] },
      },
      orderBy: { deliveryDeadline: "asc" },
      take: 8,
      include: { client: { select: { name: true } } },
    });
    const msg =
      shoots.length === 0
        ? `✅ <b>Активних дедлайнів здачі фото немає.</b>`
        : [
            `⏰ <b>Найближчі дедлайни здачі:</b>`,
            ...shoots.map((s) => {
              const overdue = s.deliveryDeadline && s.deliveryDeadline < start;
              const badge = overdue ? "🔴" : "🟡";
              return `${badge} <a href="${config.appUrl}/shoots/${s.id}">${escapeTelegramHtml(s.title)}</a> (${escapeTelegramHtml(s.client.name)}) — до ${escapeTelegramHtml(formatDateUk(s.deliveryDeadline))}`;
            }),
          ].join("\n");
    await sendTelegramMessage(msg, {
      chatId: cb.message.chat.id,
      threadId: cb.message.message_thread_id,
    });
    await answerTelegramCallbackQuery(cb.id, "Готово");
    return;
  }

  if (cb.data?.startsWith("sh:")) {
    const [, action, shootId] = cb.data.split(":");
    if (shootId) {
      const shoot = await db.shoot.findFirst({
        where: { id: shootId, studioId },
        select: {
          id: true,
          title: true,
          startTime: true,
          endTime: true,
          deliveryDeadline: true,
          deadlineDaysOffset: true,
        },
      });
      if (!shoot) {
        await answerTelegramCallbackQuery(cb.id, "Зйомку не знайдено", true);
        return;
      }

      if (action === "resched_menu") {
        const tz = await getStudioTimezone(studioId);
        await editTelegramMessage(
          cb.message.chat.id,
          cb.message.message_id,
          [
            `📅 <b>Перенести зйомку:</b> ${escapeTelegramHtml(shoot.title)}`,
            `🗓 Поточна дата: ${escapeTelegramHtml(formatDateTimeUk(shoot.startTime, tz))}`,
            `<a href="${config.appUrl}/shoots/${shoot.id}">Відкрити зйомку →</a>`,
          ].join("\n"),
          {
            inline_keyboard: [
              [
                { text: "+1 день", callback_data: `sh:resched1d:${shoot.id}` },
                { text: "+2 дні", callback_data: `sh:resched2d:${shoot.id}` },
                { text: "+7 днів", callback_data: `sh:resched7d:${shoot.id}` },
              ],
              [
                {
                  text: "✏️ Інша дата в CRM",
                  url: `${config.appUrl}/shoots/${shoot.id}`,
                },
                { text: "← Назад", callback_data: `sh:rem_back:${shoot.id}` },
              ],
            ],
          }
        );
        await answerTelegramCallbackQuery(cb.id, "Оберіть перенесення");
        return;
      }

      if (action === "cancel_ask") {
        const tz = await getStudioTimezone(studioId);
        await editTelegramMessage(
          cb.message.chat.id,
          cb.message.message_id,
          [
            `⚠️ <b>Підтвердьте скасування зйомки</b>`,
            `🎬 ${escapeTelegramHtml(shoot.title)}`,
            `🗓 ${escapeTelegramHtml(formatDateTimeUk(shoot.startTime, tz))}`,
          ].join("\n"),
          {
            inline_keyboard: [
              [
                {
                  text: "✅ Так, скасувати зйомку",
                  callback_data: `sh:cancel_yes:${shoot.id}`,
                },
                { text: "← Назад", callback_data: `sh:rem_back:${shoot.id}` },
              ],
            ],
          }
        );
        await answerTelegramCallbackQuery(cb.id, "Підтвердіть скасування");
        return;
      }

      if (action === "rem_back") {
        const tz = await getStudioTimezone(studioId);
        await editTelegramMessage(
          cb.message.chat.id,
          cb.message.message_id,
          [
            `⏰ <b>Нагадування про зйомку</b>`,
            `🎬 <b>${escapeTelegramHtml(shoot.title)}</b>`,
            `📅 ${escapeTelegramHtml(formatDateTimeUk(shoot.startTime, tz))}`,
            `<a href="${config.appUrl}/shoots/${shoot.id}">Відкрити зйомку →</a>`,
          ].join("\n"),
          {
            inline_keyboard: [
              [
                {
                  text: "📅 Перенести дату",
                  callback_data: `sh:resched_menu:${shoot.id}`,
                },
                {
                  text: "❌ Скасувати зйомку",
                  callback_data: `sh:cancel_ask:${shoot.id}`,
                },
              ],
            ],
          }
        );
        await answerTelegramCallbackQuery(cb.id);
        return;
      }

      if (
        action === "resched1d" ||
        action === "resched2d" ||
        action === "resched7d"
      ) {
        const shiftDays =
          action === "resched7d" ? 7 : action === "resched2d" ? 2 : 1;
        const shiftMs = shiftDays * 86_400_000;
        const nextStart = new Date(shoot.startTime.getTime() + shiftMs);
        const nextEnd = shoot.endTime
          ? new Date(shoot.endTime.getTime() + shiftMs)
          : null;
        const nextDeadline =
          shoot.deadlineDaysOffset && shoot.deadlineDaysOffset > 0
            ? new Date(
                nextStart.getTime() + shoot.deadlineDaysOffset * 86_400_000
              )
            : shoot.deliveryDeadline
              ? new Date(shoot.deliveryDeadline.getTime() + shiftMs)
              : null;

        await db.shoot.update({
          where: { id: shootId },
          data: {
            startTime: nextStart,
            ...(nextEnd ? { endTime: nextEnd } : {}),
            ...(nextDeadline ? { deliveryDeadline: nextDeadline } : {}),
            reminderSentAt: null,
          },
        });
        revalidatePath("/shoots");
        revalidatePath(`/shoots/${shootId}`);
        revalidatePath("/");

        const tz = await getStudioTimezone(studioId);
        const formattedNew = formatDateTimeUk(nextStart, tz);
        await editTelegramMessage(
          cb.message.chat.id,
          cb.message.message_id,
          [
            `📅 <b>Зйомку перенесено (+${shiftDays} дн.)</b>`,
            `🎬 ${escapeTelegramHtml(shoot.title)}`,
            `🗓 Нова дата: <b>${escapeTelegramHtml(formattedNew)}</b>`,
            `<a href="${config.appUrl}/shoots/${shoot.id}">Відкрити зйомку →</a>`,
          ].join("\n"),
          { inline_keyboard: [] }
        );
        await answerTelegramCallbackQuery(cb.id, `Перенесено на ${formattedNew}`);
        return;
      }

      if (action === "cancel_yes") {
        await db.shoot.update({
          where: { id: shootId },
          data: { status: "CANCELLED" },
        });
        revalidatePath("/shoots");
        revalidatePath(`/shoots/${shootId}`);
        revalidatePath("/");
        await editTelegramMessage(
          cb.message.chat.id,
          cb.message.message_id,
          [
            `❌ <b>Зйомку скасовано</b>`,
            `🎬 ${escapeTelegramHtml(shoot.title)}`,
            `<a href="${config.appUrl}/shoots/${shoot.id}">Відкрити зйомку →</a>`,
          ].join("\n"),
          { inline_keyboard: [] }
        );
        await answerTelegramCallbackQuery(cb.id, "Зйомку скасовано");
        return;
      }

      if (action === "shot" || action === "delivered") {
        const nextStatus = action === "delivered" ? "DELIVERED" : "SHOT";
        await db.shoot.update({
          where: { id: shootId },
          data: { status: nextStatus },
        });
        revalidatePath("/shoots");
        revalidatePath(`/shoots/${shootId}`);
        revalidatePath("/");
        await answerTelegramCallbackQuery(
          cb.id,
          action === "delivered" ? "Статус: Здано" : "Статус: Відзнято"
        );
        await sendTelegramMessage(
          `✅ Статус зйомки <b>${escapeTelegramHtml(shoot.title)}</b> оновлено → <b>${action === "delivered" ? "Здано" : "Відзнято"}</b>.`,
          {
            chatId: cb.message.chat.id,
            threadId: cb.message.message_thread_id,
          }
        );
        return;
      }

      if (action === "plus2d") {
        const base = shoot.deliveryDeadline ?? new Date();
        const nextDeadline = new Date(base.getTime() + 2 * 86_400_000);
        await db.shoot.update({
          where: { id: shootId },
          data: { deliveryDeadline: nextDeadline },
        });
        revalidatePath("/shoots");
        revalidatePath(`/shoots/${shootId}`);
        revalidatePath("/");
        await answerTelegramCallbackQuery(
          cb.id,
          `Дедлайн перенесено на ${formatDateUk(nextDeadline)}`
        );
        await sendTelegramMessage(
          `⏳ Дедлайн здачі для <b>${escapeTelegramHtml(shoot.title)}</b> продовжено до <b>${escapeTelegramHtml(formatDateUk(nextDeadline))}</b>.`,
          {
            chatId: cb.message.chat.id,
            threadId: cb.message.message_thread_id,
          }
        );
        return;
      }
    }
  }

  if (cb.data === "vo:lead") {
    const sourceText = cb.message.text || "";
    const parsedDraft = parseQuickAddDraftFromMessageText(sourceText);
    if (!parsedDraft) {
      await answerTelegramCallbackQuery(cb.id, "Не вдалося розпізнати чернетку", true);
      return;
    }

    const result = await db.$transaction(async (tx) => {
      const existingClient = await tx.client.findFirst({
        where: { studioId, name: { equals: parsedDraft.clientName, mode: "insensitive" } },
        select: { id: true },
      });
      const clientId = existingClient
        ? existingClient.id
        : (
            await tx.client.create({
              data: { studioId, name: parsedDraft.clientName, type: "INDIVIDUAL" },
              select: { id: true },
            })
          ).id;

      const lead = await tx.lead.create({
        data: {
          studioId,
          title: parsedDraft.title,
          clientId,
          status: "NEW",
          source: "Telegram Voice",
          estimatedPrice: parsedDraft.price > 0 ? parsedDraft.price : null,
          currency: parsedDraft.currency,
          desiredDate: parsedDraft.startTime,
          notes: parsedDraft.locationName ? `Локація: ${parsedDraft.locationName}` : null,
        },
        select: { id: true, title: true },
      });
      return { lead, clientId };
    });

    await pushClientToGoogleSheets(result.clientId);
    revalidatePath("/leads");
    revalidatePath("/clients");
    revalidatePath("/");

    await editTelegramMessage(
      cb.message.chat.id,
      cb.message.message_id,
      [
        `✅ <b>Лід створено з голосового</b>`,
        `📌 ${escapeTelegramHtml(result.lead.title)}`,
        `👤 Клієнт: ${escapeTelegramHtml(parsedDraft.clientName)}`,
        `<a href="${config.appUrl}/leads">Відкрити воронку лідів →</a>`,
      ].join("\n"),
      { inline_keyboard: [] }
    );
    await answerTelegramCallbackQuery(cb.id, "Лід створено!");
    return;
  }

  if (cb.data === "ld:confirm") {
    const sourceText = cb.message.text || "";
    const parsed = parseQuickAddLeadFromMessageText(sourceText);
    if (!parsed) {
      await answerTelegramCallbackQuery(
        cb.id,
        "Не вдалося розпізнати чернетку ліда",
        true
      );
      return;
    }

    const avatarUrl =
      parsed.instagram || parsed.facebook
        ? await resolveClientAvatarUrl({
            instagram: parsed.instagram,
            facebook: parsed.facebook,
          })
        : null;

    const result = await db.$transaction(async (tx) => {
      const existingClient = await tx.client.findFirst({
        where: {
          studioId,
          OR: [
            ...(parsed.email ? [{ email: { equals: parsed.email, mode: "insensitive" as const } }] : []),
            ...(parsed.phone ? [{ phone: parsed.phone }] : []),
            ...(parsed.instagram ? [{ instagram: { equals: parsed.instagram, mode: "insensitive" as const } }] : []),
            ...(parsed.telegram ? [{ telegram: { equals: parsed.telegram, mode: "insensitive" as const } }] : []),
            { name: { equals: parsed.clientName, mode: "insensitive" as const } },
          ],
        },
        select: { id: true },
      });

      const clientId = existingClient
        ? existingClient.id
        : (
            await tx.client.create({
              data: {
                studioId,
                name: parsed.clientName,
                type: "INDIVIDUAL",
                phone: parsed.phone,
                whatsapp: parsed.phone,
                email: parsed.email,
                instagram: parsed.instagram,
                telegram: parsed.telegram,
                facebook: parsed.facebook,
                language: parsed.language,
                avatarUrl,
              },
              select: { id: true },
            })
          ).id;

      const lead = await tx.lead.create({
        data: {
          studioId,
          title: parsed.title,
          clientId,
          status: "NEW",
          source: "Telegram",
          estimatedPrice: parsed.estimatedPrice,
          currency: parsed.currency,
          desiredDate: parsed.desiredDate ? new Date(`${parsed.desiredDate}T10:00:00`) : null,
          notes: parsed.notes,
        },
        select: { id: true, title: true },
      });

      await tx.clientActivity.create({
        data: {
          clientId,
          leadId: lead.id,
          type: "STATUS_CHANGE",
          content: "Лід додано через Telegram-бота",
        },
      });

      return { lead, clientId };
    });

    await pushClientToGoogleSheets(result.clientId);

    revalidatePath("/leads");
    revalidatePath("/clients");
    revalidatePath("/");

    await editTelegramMessage(
      cb.message.chat.id,
      cb.message.message_id,
      [
        `✅ <b>Лід додано в CRM</b>`,
        `📌 ${escapeTelegramHtml(result.lead.title)}`,
        `👤 Клієнт: ${escapeTelegramHtml(parsed.clientName)}`,
        parsed.estimatedPrice !== null
          ? `💶 ${formatMoney(parsed.estimatedPrice, parsed.currency)}`
          : null,
        `<a href="${config.appUrl}/leads">Відкрити воронку лідів →</a>`,
      ]
        .filter(Boolean)
        .join("\n"),
      { inline_keyboard: [] }
    );
    await answerTelegramCallbackQuery(cb.id, "Лід створено!");
    return;
  }

  if (cb.data === "qa:confirm") {
    const sourceText = cb.message.text || "";
    const parsed = parseQuickAddDraftFromMessageText(sourceText);
    if (!parsed) {
      await answerTelegramCallbackQuery(
        cb.id,
        "Не вдалося розпізнати чернетку з повідомлення",
        true
      );
      return;
    }

    const created = await db.$transaction(async (tx) => {
      const existingClient = await tx.client.findFirst({
        where: { studioId, name: { equals: parsed.clientName, mode: "insensitive" } },
        select: { id: true, name: true },
      });

      const clientId = existingClient
        ? existingClient.id
        : (
            await tx.client.create({
              data: {
                studioId,
                name: parsed.clientName,
                type: "INDIVIDUAL",
              },
              select: { id: true },
            })
          ).id;

      return tx.shoot.create({
        data: {
          studioId,
          title: parsed.title,
          shootType: parsed.shootType,
          status: "PLANNED",
          clientId,
          startTime: parsed.startTime,
          endTime: parsed.endTime,
          locationName: parsed.locationName || null,
          price: parsed.price,
          deposit: 0,
          currency: parsed.currency,
        },
        select: { id: true, title: true, startTime: true },
      });
    });

    revalidatePath("/shoots");
    revalidatePath("/clients");
    revalidatePath("/");

    await editTelegramMessage(
      cb.message.chat.id,
      cb.message.message_id,
      [
        `✅ <b>Зйомку створено в PhotoFlow</b>`,
        `🎬 ${escapeTelegramHtml(created.title)}`,
        `👤 Клієнт: ${escapeTelegramHtml(parsed.clientName)}`,
        `📅 ${escapeTelegramHtml(formatDateTimeUk(created.startTime))}`,
        parsed.price > 0 ? `💶 ${formatMoney(parsed.price, parsed.currency)}` : null,
        `<a href="${config.appUrl}/shoots/${created.id}">Відкрити зйомку →</a>`,
      ]
        .filter(Boolean)
        .join("\n"),
      { inline_keyboard: [] }
    );
    await answerTelegramCallbackQuery(cb.id, "Зйомку створено!");
  }
}

export async function POST(request: Request) {
  if (!verifyTelegramWebhookSecret(request.headers.get("x-telegram-bot-api-secret-token"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let update: TelegramUpdate;
  try {
    update = (await request.json()) as TelegramUpdate;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (update.callback_query) {
    await handleCallbackQuery(update);
    return NextResponse.json({ ok: true });
  }

  const message = update.message;
  if (!message || message.from?.is_bot) {
    return NextResponse.json({ ok: true });
  }

  const botUsername = await resolveOwnBotUsername();
  const config = getTelegramConfig();

  const studioCtx = await resolveTelegramStudio(
    message.chat.id,
    message.chat.type,
    message.message_thread_id,
    message.from?.id
  );

  // Voice / Audio Quick-Add (strictly inside allowed topic/private admin chat)
  const voiceMedia = message.voice ?? message.audio;
  if (voiceMedia && !message.text) {
    if (!studioCtx) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const transcriptRes = await transcribeTelegramVoice(
      voiceMedia.file_id,
      voiceMedia.mime_type
    );
    if (!transcriptRes.ok) {
      await sendTelegramMessage(`🎙️ ⚠️ ${escapeTelegramHtml(transcriptRes.error)}`, {
        chatId: message.chat.id,
        threadId: message.message_thread_id,
        replyToMessageId: message.message_id,
      });
      return NextResponse.json({ ok: true });
    }

    const transcript = transcriptRes.text;
    const draft = await parseQuickAddShootText(transcript);
    await sendTelegramMessage(
      `🎙️ <i>«${escapeTelegramHtml(transcript)}»</i>\n\n` +
        formatQuickAddDraftHtml(draft),
      {
        chatId: message.chat.id,
        threadId: message.message_thread_id,
        replyToMessageId: message.message_id,
        replyMarkup: {
          inline_keyboard: [
            [
              { text: "✅ Створити зйомку", callback_data: "qa:confirm" },
              { text: "👤 Додати як лід", callback_data: "vo:lead" },
            ],
            [{ text: "❌ Скасувати", callback_data: "qa:cancel" }],
          ],
        },
      }
    );
    return NextResponse.json({ ok: true });
  }

  const text = (message.text || message.caption || "").trim();
  if (!text) {
    return NextResponse.json({ ok: true });
  }

  const cmdInfo = extractCommandForBot(message, botUsername);

  const isExplicitChatIdToUs =
    cmdInfo?.command === "/chatid" &&
    (!config.threadId ||
      (Boolean(botUsername) && cmdInfo.targetBot === botUsername) ||
      isAllowedTelegramThread(message) ||
      Boolean(studioCtx));

  if (!studioCtx && !isAllowedTelegramThread(message) && !isExplicitChatIdToUs) {
    // Strictly ignore all messages from other topics in a shared forum supergroup
    return NextResponse.json({ ok: true, ignored: true });
  }

  if (!isMessageAddressedToBot(message, botUsername)) {
    // Ignore casual group chatter or commands/replies aimed at another bot (e.g. Content Factory)
    return NextResponse.json({ ok: true, ignored: true });
  }

  if (cmdInfo?.command === "/chatid") {
    const lines = [
      `🆔 <b>Дані цього чату для PhotoFlow:</b>`,
      `<code>Chat ID: ${message.chat.id}</code>`,
      message.message_thread_id
        ? `<code>Topic / Thread ID: ${message.message_thread_id}</code>`
        : `<i>Гілка (Topic): немає або загальний чат</i>`,
      message.from?.id ? `<code>Telegram User ID: ${message.from.id}</code>` : null,
      `\nВставте Chat ID (і Topic ID, якщо є) в розділ <b>Налаштування → Telegram-бот</b> вашої студії.`,
    ].filter(Boolean);

    await sendTelegramMessage(lines.join("\n"), {
      chatId: message.chat.id,
      threadId: message.message_thread_id,
      replyToMessageId: message.message_id,
    });
    return NextResponse.json({ ok: true });
  }

  if (cmdInfo?.command === "/start" || cmdInfo?.command === "/help") {
    if (!isAuthorizedAdminUser(message.from?.id)) {
      return NextResponse.json({ ok: true });
    }
    const helpLines = [
      `📸 <b>PhotoFlow Admin Bot</b>`,
      ``,
      `У спільній групі реагую лише на свої команди, <code>@${escapeTelegramHtml(config.botUsername || "photoflow_bot")}</code> або відповіді на мої повідомлення.`,
      ``,
      `<b>Команди:</b>`,
      `/today — зйомки на сьогодні`,
      `/deadlines — дедлайни здачі фото`,
      `/leads — активні ліди у воронці`,
      `/lead &lt;текст&gt; — швидко додати новий лід + клієнта у CRM`,
      `/shoot &lt;текст&gt; — швидке додавання зйомки (чернетка + підтвердження)`,
      `/digest [ГГ:ХХ | on | off] — налаштування часу щоденного дайджесту`,
      `/remind [години | on | off] — нагадування перед зйомкою`,
      `/chatid — показати Chat ID та Topic ID для налаштування`,
    ];
    await sendTelegramMessage(helpLines.join("\n"), {
      chatId: message.chat.id,
      threadId: message.message_thread_id,
      replyToMessageId: message.message_id,
    });
    return NextResponse.json({ ok: true });
  }

  if (!studioCtx && !isUserAllowedInChat(message)) {
    if (!config.chatId && isAuthorizedAdminUser(message.from?.id)) {
      await sendTelegramMessage(
        `⚠️ Бот ще не прив’язаний до групи. Виконайте <code>/chatid</code> у потрібній групі та додайте <code>TELEGRAM_CHAT_ID</code> у Vercel.`,
        {
          chatId: message.chat.id,
          threadId: message.message_thread_id,
          replyToMessageId: message.message_id,
        }
      );
    }
    return NextResponse.json({ ok: true });
  }
  const studioId = studioCtx?.studioId ?? "default";

  if (cmdInfo?.command === "/today") {
    const tz = await getStudioTimezone(studioId);
    const { start, end } = getStudioDayBounds(tz);
    const shoots = await db.shoot.findMany({
      where: {
        studioId,
        startTime: { gte: start, lt: end },
        status: { not: "CANCELLED" },
      },
      orderBy: { startTime: "asc" },
      include: { client: { select: { name: true } } },
    });

    const msg =
      shoots.length === 0
        ? `🎬 <b>Сьогодні (${escapeTelegramHtml(formatDateUk(new Date(), tz))})</b> зйомок немає.`
        : [
            `🎬 <b>Зйомки сьогодні (${shoots.length}):</b>`,
            ...shoots.map(
              (s) =>
                `• <a href="${config.appUrl}/shoots/${s.id}">${escapeTelegramHtml(s.title)}</a> — ${escapeTelegramHtml(formatDateTimeUk(s.startTime, tz))} (${escapeTelegramHtml(s.client.name)})`
            ),
          ].join("\n");

    await sendTelegramMessage(msg, {
      chatId: message.chat.id,
      threadId: message.message_thread_id,
      replyToMessageId: message.message_id,
    });
    return NextResponse.json({ ok: true });
  }

  if (cmdInfo?.command === "/deadlines") {
    const tz = await getStudioTimezone(studioId);
    const { start } = getStudioDayBounds(tz);
    const shoots = await db.shoot.findMany({
      where: {
        studioId,
        deliveryDeadline: { not: null },
        status: { notIn: ["DELIVERED", "CANCELLED"] },
      },
      orderBy: { deliveryDeadline: "asc" },
      take: 8,
      include: { client: { select: { name: true } } },
    });

    const msg =
      shoots.length === 0
        ? `✅ <b>Активних дедлайнів здачі фото немає.</b>`
        : [
            `⏰ <b>Найближчі дедлайни здачі:</b>`,
            ...shoots.map((s) => {
              const overdue = s.deliveryDeadline && s.deliveryDeadline < start;
              const badge = overdue ? "🔴" : "🟡";
              return `${badge} <a href="${config.appUrl}/shoots/${s.id}">${escapeTelegramHtml(s.title)}</a> (${escapeTelegramHtml(s.client.name)}) — до ${escapeTelegramHtml(formatDateUk(s.deliveryDeadline, tz))}`;
            }),
          ].join("\n");

    await sendTelegramMessage(msg, {
      chatId: message.chat.id,
      threadId: message.message_thread_id,
      replyToMessageId: message.message_id,
    });
    return NextResponse.json({ ok: true });
  }

  if (cmdInfo?.command === "/leads") {
    const leads = await db.lead.findMany({
      where: {
        studioId,
        status: { in: ["NEW", "PRICE_SENT", "SCHEDULING", "AWAITING_DEPOSIT"] },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { client: { select: { name: true } } },
    });

    const msg =
      leads.length === 0
        ? `📭 <b>Активних лідів у воронці зараз немає.</b>`
        : [
            `⚡ <b>Активні ліди (${leads.length}):</b>`,
            ...leads.map((l) => {
              const priceLabel = l.estimatedPrice
                ? ` · ${formatMoney(Number(l.estimatedPrice), l.currency)}`
                : "";
              const clientLabel = l.client?.name ? ` (${l.client.name})` : "";
              return `• <b>${escapeTelegramHtml(l.title)}</b>${escapeTelegramHtml(clientLabel)}${escapeTelegramHtml(priceLabel)}`;
            }),
            `<a href="${config.appUrl}/leads">Відкрити CRM →</a>`,
          ].join("\n");

    await sendTelegramMessage(msg, {
      chatId: message.chat.id,
      threadId: message.message_thread_id,
      replyToMessageId: message.message_id,
    });
    return NextResponse.json({ ok: true });
  }

  if (cmdInfo?.command === "/digest") {
    const arg = cmdInfo.args.trim().toLowerCase();
    const current = await db.studioSettings.upsert({
      where: { studioId },
      create: { studioId },
      update: {},
      select: {
        digestEnabled: true,
        digestTime: true,
        digestTimezone: true,
        shootReminderEnabled: true,
        shootReminderHoursBefore: true,
      },
    });

    if (!arg) {
      await sendTelegramMessage(
        [
          `⏰ <b>Розклад сповіщень PhotoFlow</b>`,
          `• Дайджест: <b>${current.digestEnabled ? `увімкнено о ${current.digestTime}` : "вимкнено"}</b> (${escapeTelegramHtml(current.digestTimezone)})`,
          `• Нагадування до зйомки: <b>${current.shootReminderEnabled ? `за ${current.shootReminderHoursBefore} год` : "вимкнено"}</b>`,
          ``,
          `Змінити час дайджесту: <code>/digest 09:30</code> або <code>/digest off</code>`,
          `Змінити нагадування: <code>/remind 3</code> (год до зйомки) або <code>/remind off</code>`,
        ].join("\n"),
        {
          chatId: message.chat.id,
          threadId: message.message_thread_id,
          replyToMessageId: message.message_id,
        }
      );
      return NextResponse.json({ ok: true });
    }

    if (arg === "off" || arg === "викл") {
      await db.studioSettings.update({
        where: { studioId },
        data: { digestEnabled: false },
      });
      await sendTelegramMessage(`🔕 Щоденний дайджест вимкнено.`, {
        chatId: message.chat.id,
        threadId: message.message_thread_id,
        replyToMessageId: message.message_id,
      });
      return NextResponse.json({ ok: true });
    }

    if (arg === "on" || arg === "увімк") {
      await db.studioSettings.update({
        where: { studioId },
        data: { digestEnabled: true },
      });
      await sendTelegramMessage(
        `🔔 Щоденний дайджест увімкнено о <b>${current.digestTime}</b> (${escapeTelegramHtml(current.digestTimezone)}).`,
        {
          chatId: message.chat.id,
          threadId: message.message_thread_id,
          replyToMessageId: message.message_id,
        }
      );
      return NextResponse.json({ ok: true });
    }

    const timeMatch = arg.match(/^([01]?\d|2[0-3])[:.]([0-5]\d)$/);
    if (!timeMatch) {
      await sendTelegramMessage(
        `⚠️ Невірний формат. Приклад: <code>/digest 09:30</code> або <code>/digest off</code>`,
        {
          chatId: message.chat.id,
          threadId: message.message_thread_id,
          replyToMessageId: message.message_id,
        }
      );
      return NextResponse.json({ ok: true });
    }

    const formattedTime = `${timeMatch[1].padStart(2, "0")}:${timeMatch[2]}`;
    const { hhmm } = getZonedClock(new Date(), current.digestTimezone);
    await db.studioSettings.update({
      where: { studioId },
      data: {
        digestEnabled: true,
        digestTime: formattedTime,
        ...(formattedTime > hhmm ? { lastDigestDate: null } : {}),
      },
    });
    revalidatePath("/finances");

    await sendTelegramMessage(
      `✅ Щоденний дайджест налаштовано на <b>${formattedTime}</b> (${escapeTelegramHtml(current.digestTimezone)}).`,
      {
        chatId: message.chat.id,
        threadId: message.message_thread_id,
        replyToMessageId: message.message_id,
      }
    );
    return NextResponse.json({ ok: true });
  }

  if (cmdInfo?.command === "/remind") {
    const arg = cmdInfo.args.trim().toLowerCase();
    const current = await db.studioSettings.upsert({
      where: { studioId },
      create: { studioId },
      update: {},
      select: { shootReminderEnabled: true, shootReminderHoursBefore: true },
    });

    if (!arg) {
      await sendTelegramMessage(
        `⏰ Нагадування до зйомки зараз: <b>${current.shootReminderEnabled ? `за ${current.shootReminderHoursBefore} год` : "вимкнено"}</b>.\nЗмінити: <code>/remind 3</code> або <code>/remind off</code>`,
        {
          chatId: message.chat.id,
          threadId: message.message_thread_id,
          replyToMessageId: message.message_id,
        }
      );
      return NextResponse.json({ ok: true });
    }

    if (arg === "off" || arg === "викл") {
      await db.studioSettings.update({
        where: { studioId },
        data: { shootReminderEnabled: false },
      });
      await sendTelegramMessage(`🔕 Нагадування перед зйомками вимкнено.`, {
        chatId: message.chat.id,
        threadId: message.message_thread_id,
        replyToMessageId: message.message_id,
      });
      return NextResponse.json({ ok: true });
    }

    if (arg === "on" || arg === "увімк") {
      await db.studioSettings.update({
        where: { studioId },
        data: { shootReminderEnabled: true },
      });
      await sendTelegramMessage(
        `🔔 Нагадування перед зйомками увімкнено (за <b>${current.shootReminderHoursBefore} год</b>).`,
        {
          chatId: message.chat.id,
          threadId: message.message_thread_id,
          replyToMessageId: message.message_id,
        }
      );
      return NextResponse.json({ ok: true });
    }

    const hours = Number.parseInt(arg, 10);
    if (!Number.isInteger(hours) || hours < 1 || hours > 168) {
      await sendTelegramMessage(
        `⚠️ Вкажіть кількість годин від 1 до 168. Приклад: <code>/remind 24</code> або <code>/remind 3</code>`,
        {
          chatId: message.chat.id,
          threadId: message.message_thread_id,
          replyToMessageId: message.message_id,
        }
      );
      return NextResponse.json({ ok: true });
    }

    await db.studioSettings.update({
      where: { studioId },
      data: { shootReminderEnabled: true, shootReminderHoursBefore: hours },
    });
    revalidatePath("/finances");

    await sendTelegramMessage(
      `✅ Нагадування перед зйомками надходитимуть за <b>${hours} год</b> до старту.`,
      {
        chatId: message.chat.id,
        threadId: message.message_thread_id,
        replyToMessageId: message.message_id,
      }
    );
    return NextResponse.json({ ok: true });
  }

  if (cmdInfo?.command === "/lead") {
    const raw = cmdInfo.args.trim();
    if (!raw) {
      await sendTelegramMessage(
        `📝 Вкажіть дані ліда після команди.\nПриклад:\n<code>/lead Олена Коваль @olena.ph +380501234567, портрет 15.05.2026, 250 EUR, мова укр</code>`,
        {
          chatId: message.chat.id,
          threadId: message.message_thread_id,
          replyToMessageId: message.message_id,
        }
      );
      return NextResponse.json({ ok: true });
    }

    const entries = await parseScatteredCrmText(raw);
    const first = entries[0];
    if (!first) {
      await sendTelegramMessage(`⚠️ Не вдалося розпізнати текст ліда.`, {
        chatId: message.chat.id,
        threadId: message.message_thread_id,
        replyToMessageId: message.message_id,
      });
      return NextResponse.json({ ok: true });
    }

    await sendTelegramMessage(
      formatQuickAddLeadHtml({
        title: first.shootTitle || `Запит — ${first.name}`,
        clientName: first.name,
        phone: first.phone,
        email: first.email,
        instagram: first.instagram,
        telegram: first.telegram,
        facebook: first.facebook,
        language: first.language,
        estimatedPrice: first.shootPrice,
        currency: first.shootCurrency,
        desiredDate: first.shootDate,
        notes: first.notes,
      }),
      {
        chatId: message.chat.id,
        threadId: message.message_thread_id,
        replyToMessageId: message.message_id,
        replyMarkup: {
          inline_keyboard: [
            [
              { text: "✅ Створити лід", callback_data: "ld:confirm" },
              { text: "❌ Скасувати", callback_data: "ld:cancel" },
            ],
          ],
        },
      }
    );
    return NextResponse.json({ ok: true });
  }

  if (cmdInfo?.command === "/shoot") {
    await handleQuickAddPreview(message, cmdInfo.args);
    return NextResponse.json({ ok: true });
  }

  if (cmdInfo) {
    // Unknown slash command (e.g. /new for another bot) — ignore cleanly
    return NextResponse.json({ ok: true, ignored: true });
  }

  // Non-command message explicitly addressed to our bot (@mention or direct reply) -> Quick-Add shoot preview
  const stripped = botUsername
    ? text.replace(new RegExp(`@${botUsername}`, "gi"), "").trim()
    : text;

  await handleQuickAddPreview(message, stripped);
  return NextResponse.json({ ok: true });
}
