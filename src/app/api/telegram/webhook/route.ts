import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { parseScatteredCrmText } from "@/lib/crm-text-parser";
import { db } from "@/lib/db";
import { pushClientToGoogleSheets } from "@/lib/google-sheets";
import { resolveClientAvatarUrl } from "@/lib/social-avatar";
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

function getBerlinDayBounds(now = new Date()): { start: Date; end: Date } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = Number.parseInt(p.value, 10);
  }

  const approxStart = new Date(Date.UTC(map.year, map.month - 1, map.day, 0, 0, 0));
  const localParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(approxStart);
  const lp: Record<string, number> = {};
  for (const p of localParts) {
    if (p.type !== "literal") lp[p.type] = Number.parseInt(p.value, 10);
  }
  const asUtc = Date.UTC(
    lp.year,
    lp.month - 1,
    lp.day,
    lp.hour === 24 ? 0 : lp.hour,
    lp.minute,
    0
  );
  const offsetMs = asUtc - approxStart.getTime();
  const start = new Date(approxStart.getTime() - offsetMs);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, end };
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
  const chatAllowed =
    (isAuthorizedTelegramChat(cb.message.chat.id) && isAuthorizedAdminUser(cb.from?.id)) ||
    (cb.message.chat.type === "private" &&
      config.adminIds.length > 0 &&
      isAuthorizedAdminUser(cb.from?.id));

  if (
    !chatAllowed ||
    (cb.message.chat.type !== "private" && !isAllowedTelegramThread(cb.message))
  ) {
    await answerTelegramCallbackQuery(cb.id, "Недостатньо прав або інша гілка", true);
    return;
  }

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
      where: { status: { in: ["NEW", "PRICE_SENT", "SCHEDULING", "AWAITING_DEPOSIT"] } },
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
    const { start } = getBerlinDayBounds();
    const shoots = await db.shoot.findMany({
      where: {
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
      const shoot = await db.shoot.findUnique({
        where: { id: shootId },
        select: { id: true, title: true, deliveryDeadline: true },
      });
      if (!shoot) {
        await answerTelegramCallbackQuery(cb.id, "Зйомку не знайдено", true);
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
        where: { name: { equals: parsedDraft.clientName, mode: "insensitive" } },
        select: { id: true },
      });
      const clientId = existingClient
        ? existingClient.id
        : (
            await tx.client.create({
              data: { name: parsedDraft.clientName, type: "INDIVIDUAL" },
              select: { id: true },
            })
          ).id;

      const lead = await tx.lead.create({
        data: {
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
        where: { name: { equals: parsed.clientName, mode: "insensitive" } },
        select: { id: true, name: true },
      });

      const clientId = existingClient
        ? existingClient.id
        : (
            await tx.client.create({
              data: {
                name: parsed.clientName,
                type: "INDIVIDUAL",
              },
              select: { id: true },
            })
          ).id;

      return tx.shoot.create({
        data: {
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

  // Voice / Audio Quick-Add (strictly inside allowed topic/private admin chat)
  const voiceMedia = message.voice ?? message.audio;
  if (voiceMedia && !message.text) {
    const inDedicatedTopic =
      message.chat.type === "private" ||
      (Boolean(config.threadId) && message.message_thread_id === config.threadId);
    if (!inDedicatedTopic || !isUserAllowedInChat(message)) {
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
      isAllowedTelegramThread(message));

  if (!isAllowedTelegramThread(message) && !isExplicitChatIdToUs) {
    // Strictly ignore all messages from other topics in a shared forum supergroup
    return NextResponse.json({ ok: true, ignored: true });
  }

  if (!isMessageAddressedToBot(message, botUsername)) {
    // Ignore casual group chatter or commands/replies aimed at another bot (e.g. Content Factory)
    return NextResponse.json({ ok: true, ignored: true });
  }

  if (cmdInfo?.command === "/chatid") {
    if (!isAuthorizedAdminUser(message.from?.id)) {
      return NextResponse.json({ ok: true });
    }
    const lines = [
      `🆔 <b>Дані цього чату для PhotoFlow:</b>`,
      `<code>TELEGRAM_CHAT_ID=${message.chat.id}</code>`,
      message.message_thread_id
        ? `<code>TELEGRAM_THREAD_ID=${message.message_thread_id}</code>`
        : `<i>Гілка (Topic): немає або загальний чат</i>`,
      message.from?.id ? `<code>TELEGRAM_ADMIN_IDS=${message.from.id}</code>` : null,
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

  if (!isUserAllowedInChat(message)) {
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

  if (cmdInfo?.command === "/today") {
    const { start, end } = getBerlinDayBounds();
    const shoots = await db.shoot.findMany({
      where: {
        startTime: { gte: start, lt: end },
        status: { not: "CANCELLED" },
      },
      orderBy: { startTime: "asc" },
      include: { client: { select: { name: true } } },
    });

    const msg =
      shoots.length === 0
        ? `🎬 <b>Сьогодні (${escapeTelegramHtml(formatDateUk(new Date()))})</b> зйомок немає.`
        : [
            `🎬 <b>Зйомки сьогодні (${shoots.length}):</b>`,
            ...shoots.map(
              (s) =>
                `• <a href="${config.appUrl}/shoots/${s.id}">${escapeTelegramHtml(s.title)}</a> — ${escapeTelegramHtml(formatDateTimeUk(s.startTime))} (${escapeTelegramHtml(s.client.name)})`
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
    const { start } = getBerlinDayBounds();
    const shoots = await db.shoot.findMany({
      where: {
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
      chatId: message.chat.id,
      threadId: message.message_thread_id,
      replyToMessageId: message.message_id,
    });
    return NextResponse.json({ ok: true });
  }

  if (cmdInfo?.command === "/leads") {
    const leads = await db.lead.findMany({
      where: { status: { in: ["NEW", "PRICE_SENT", "SCHEDULING", "AWAITING_DEPOSIT"] } },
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
      where: { id: "default" },
      create: { id: "default" },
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
        where: { id: "default" },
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
        where: { id: "default" },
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
      where: { id: "default" },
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
      where: { id: "default" },
      create: { id: "default" },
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
        where: { id: "default" },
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
        where: { id: "default" },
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
      where: { id: "default" },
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
