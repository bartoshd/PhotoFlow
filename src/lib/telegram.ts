import crypto from "crypto";
import { db } from "@/lib/db";
import { autoAdvancePastPlannedShoots } from "@/lib/shoot-lifecycle";
import { getStudioTimezone } from "@/lib/studio-timezone";
import {
  STUDIO_TIMEZONE,
  addDaysToYmd,
  getZonedClock,
  getZonedYmd,
  makeZonedDate,
  parseStudioDateInput,
} from "@/lib/timezone";
import { formatDateTimeUk, formatMoney } from "@/lib/utils";
import type { Currency } from "@prisma/client";

export { getZonedClock };

const TELEGRAM_API_BASE = "https://api.telegram.org";
const DEFAULT_TIMEZONE = STUDIO_TIMEZONE;

function isTimeInQuietHours(hhmm: string, start: string, end: string): boolean {
  if (start === end) return false;
  if (start > end) {
    return hhmm >= start || hhmm < end;
  }
  return hhmm >= start && hhmm < end;
}

function isTimeInEveningWindow(
  hhmm: string,
  eveningStart: string,
  quietEnabled: boolean,
  quietStart: string,
  quietEnd: string
): boolean {
  if (quietEnabled && isTimeInQuietHours(hhmm, quietStart, quietEnd)) {
    return false;
  }
  if (!quietEnabled) {
    return hhmm >= eveningStart;
  }
  if (quietStart > eveningStart) {
    return hhmm >= eveningStart && hhmm < quietStart;
  }
  return hhmm >= eveningStart;
}

export interface TelegramConfig {
  botToken: string;
  chatId: string;
  threadId?: number;
  botUsername: string;
  adminIds: string[];
  webhookSecret: string;
  cronSecret: string;
  appUrl: string;
  configured: boolean;
}

export interface TelegramUser {
  id: number;
  is_bot?: boolean;
  first_name?: string;
  last_name?: string;
  username?: string;
}

export interface TelegramChat {
  id: number;
  type: "private" | "group" | "supergroup" | "channel";
  title?: string;
  username?: string;
}

export interface TelegramMediaFile {
  file_id: string;
  mime_type?: string;
  duration?: number;
  file_size?: number;
}

export interface TelegramMessage {
  message_id: number;
  message_thread_id?: number;
  from?: TelegramUser;
  chat: TelegramChat;
  date: number;
  text?: string;
  caption?: string;
  voice?: TelegramMediaFile;
  audio?: TelegramMediaFile;
  reply_to_message?: TelegramMessage;
}

export interface TelegramCallbackQuery {
  id: string;
  from: TelegramUser;
  message?: TelegramMessage;
  data?: string;
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

export interface ParsedQuickAddShoot {
  title: string;
  clientName: string;
  locationName: string;
  startTime: Date;
  endTime: Date;
  price: number;
  currency: Currency;
  shootType: string;
}

function deriveWebhookSecret(): string {
  const explicit = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (explicit) return explicit;
  const base =
    process.env.SESSION_SECRET?.trim() ||
    process.env.ADMIN_PASSWORD?.trim() ||
    "photoflow-telegram-webhook";
  return crypto
    .createHmac("sha256", base)
    .update("photoflow:telegram-webhook-secret")
    .digest("hex")
    .slice(0, 48);
}

function resolveAppUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) return `https://${vercelProd.replace(/\/+$/, "")}`;
  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) return `https://${vercelUrl.replace(/\/+$/, "")}`;
  return "https://photoflow-xi.vercel.app";
}

export function getTelegramConfig(): TelegramConfig {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim() || "";
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim() || "";
  const rawThread = process.env.TELEGRAM_THREAD_ID?.trim();
  const parsedThread = rawThread ? Number.parseInt(rawThread, 10) : NaN;
  const threadId = Number.isInteger(parsedThread) && parsedThread > 0 ? parsedThread : undefined;
  const botUsername = (process.env.TELEGRAM_BOT_USERNAME?.trim() || "")
    .replace(/^@/, "")
    .toLowerCase();
  const adminIds = (process.env.TELEGRAM_ADMIN_IDS || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  const webhookSecret = deriveWebhookSecret();
  const cronSecret = process.env.CRON_SECRET?.trim() || "";
  const appUrl = resolveAppUrl();

  return {
    botToken,
    chatId,
    threadId,
    botUsername,
    adminIds,
    webhookSecret,
    cronSecret,
    appUrl,
    configured: Boolean(botToken && chatId),
  };
}

export function constantTimeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function verifyTelegramWebhookSecret(headerValue: string | null): boolean {
  if (!headerValue) return false;
  const { webhookSecret } = getTelegramConfig();
  return constantTimeEqual(headerValue.trim(), webhookSecret);
}

export function escapeTelegramHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function callTelegramApi<T = unknown>(
  method: string,
  payload: Record<string, unknown>,
  tokenOverride?: string
): Promise<{ ok: boolean; result?: T; description?: string }> {
  const token = tokenOverride || getTelegramConfig().botToken;
  if (!token) {
    return { ok: false, description: "TELEGRAM_BOT_TOKEN is not configured" };
  }

  try {
    const response = await fetch(`${TELEGRAM_API_BASE}/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });

    const data = (await response.json().catch(() => null)) as {
      ok?: boolean;
      result?: T;
      description?: string;
    } | null;

    if (!response.ok || !data?.ok) {
      return {
        ok: false,
        description: data?.description || `HTTP ${response.status}`,
      };
    }

    return { ok: true, result: data.result };
  } catch (error) {
    return {
      ok: false,
      description: error instanceof Error ? error.message : "Telegram API error",
    };
  }
}

export interface SendMessageOptions {
  chatId?: string | number;
  threadId?: number;
  replyToMessageId?: number;
  replyMarkup?: Record<string, unknown>;
}

export async function sendTelegramMessage(
  htmlText: string,
  options: SendMessageOptions = {}
): Promise<{ ok: boolean; messageId?: number; description?: string }> {
  const config = getTelegramConfig();
  const targetChatId = options.chatId ?? config.chatId;
  if (!config.botToken || !targetChatId) {
    return { ok: false, description: "Telegram is not configured" };
  }

  const effectiveThreadId =
    options.threadId ??
    (String(targetChatId) === config.chatId ? config.threadId : undefined);

  const payload: Record<string, unknown> = {
    chat_id: targetChatId,
    text: htmlText,
    parse_mode: "HTML",
    disable_web_page_preview: true,
  };

  if (effectiveThreadId) {
    payload.message_thread_id = effectiveThreadId;
  }
  if (options.replyToMessageId) {
    payload.reply_to_message_id = options.replyToMessageId;
  }
  if (options.replyMarkup) {
    payload.reply_markup = options.replyMarkup;
  }

  const res = await callTelegramApi<{ message_id: number }>("sendMessage", payload);
  return {
    ok: res.ok,
    messageId: res.result?.message_id,
    description: res.description,
  };
}

export async function editTelegramMessage(
  chatId: string | number,
  messageId: number,
  htmlText: string,
  replyMarkup?: Record<string, unknown>
): Promise<{ ok: boolean; description?: string }> {
  const payload: Record<string, unknown> = {
    chat_id: chatId,
    message_id: messageId,
    text: htmlText,
    parse_mode: "HTML",
    disable_web_page_preview: true,
  };
  if (replyMarkup !== undefined) {
    payload.reply_markup = replyMarkup;
  }
  const res = await callTelegramApi("editMessageText", payload);
  return { ok: res.ok, description: res.description };
}

export async function answerTelegramCallbackQuery(
  callbackQueryId: string,
  text?: string,
  showAlert = false
): Promise<void> {
  await callTelegramApi("answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    ...(text ? { text } : {}),
    show_alert: showAlert,
  });
}

export async function registerTelegramWebhookAndCommands(webhookUrl: string): Promise<{
  ok: boolean;
  botUsername?: string;
  description?: string;
}> {
  const config = getTelegramConfig();
  if (!config.botToken) {
    return { ok: false, description: "Змінна TELEGRAM_BOT_TOKEN не налаштована на сервері" };
  }

  const hookRes = await callTelegramApi("setWebhook", {
    url: webhookUrl,
    secret_token: config.webhookSecret,
    allowed_updates: ["message", "callback_query"],
  });

  if (!hookRes.ok) {
    return { ok: false, description: hookRes.description || "Помилка setWebhook" };
  }

  await callTelegramApi("setMyCommands", {
    commands: [
      { command: "today", description: "Зйомки на сьогодні" },
      { command: "deadlines", description: "Дедлайни здачі фото" },
      { command: "leads", description: "Нові ліди у воронці" },
      { command: "lead", description: "Швидко додати лід у CRM" },
      { command: "shoot", description: "Швидко додати зйомку текстом" },
      { command: "digest", description: "Час щоденного дайджесту (напр. /digest 09:30)" },
      { command: "remind", description: "Нагадування до зйомки (напр. /remind 3)" },
      { command: "chatid", description: "Показати ID групи / теми" },
      { command: "help", description: "Довідка команд" },
    ],
  });

  const meRes = await callTelegramApi<{ username?: string }>("getMe", {});
  return {
    ok: true,
    botUsername: meRes.result?.username,
  };
}

export function isAuthorizedAdminUser(userId?: number): boolean {
  const { adminIds } = getTelegramConfig();
  if (adminIds.length === 0) return true;
  if (!userId) return false;
  return adminIds.includes(String(userId));
}

export function isAuthorizedTelegramChat(chatId: number): boolean {
  const { chatId: configuredChatId } = getTelegramConfig();
  if (!configuredChatId) return false;
  return String(chatId) === configuredChatId;
}

export function isAllowedTelegramThread(message: TelegramMessage): boolean {
  if (message.chat.type === "private") return true;
  const { threadId } = getTelegramConfig();
  if (!threadId) return true;
  return message.message_thread_id === threadId;
}

let cachedOwnBotUsername: string | null = null;

export async function resolveOwnBotUsername(): Promise<string> {
  const { botUsername } = getTelegramConfig();
  if (botUsername) return botUsername;
  if (cachedOwnBotUsername) return cachedOwnBotUsername;

  const meRes = await callTelegramApi<{ username?: string }>("getMe", {});
  const resolved = (meRes.result?.username || "").replace(/^@/, "").toLowerCase();
  if (resolved) {
    cachedOwnBotUsername = resolved;
  }
  return resolved;
}

export function extractCommandForBot(
  message: TelegramMessage,
  knownBotUsername?: string
): {
  command: string;
  args: string;
  targetBot: string;
  targetedToOtherBot: boolean;
} | null {
  const text = (message.text || message.caption || "").trim();
  if (!text.startsWith("/")) return null;

  const firstSpace = text.search(/\s/);
  const head = firstSpace === -1 ? text : text.slice(0, firstSpace);
  const args = firstSpace === -1 ? "" : text.slice(firstSpace + 1).trim();

  const atIndex = head.indexOf("@");
  const command = (atIndex === -1 ? head : head.slice(0, atIndex)).toLowerCase();
  const targetBot = atIndex === -1 ? "" : head.slice(atIndex + 1).toLowerCase();

  const expectedUsername = (knownBotUsername || getTelegramConfig().botUsername || "").toLowerCase();
  const targetedToOtherBot = Boolean(targetBot && expectedUsername && targetBot !== expectedUsername);

  return { command, args, targetBot, targetedToOtherBot };
}

const KNOWN_BOT_COMMANDS = new Set([
  "/start",
  "/help",
  "/chatid",
  "/today",
  "/deadlines",
  "/leads",
  "/lead",
  "/shoot",
  "/digest",
  "/remind",
]);

export function isMessageAddressedToBot(
  message: TelegramMessage,
  knownBotUsername?: string
): boolean {
  if (message.chat.type === "private") return true;

  const cmd = extractCommandForBot(message, knownBotUsername);
  if (cmd) {
    // Only handle commands that actually belong to PhotoFlow (never hijack /new etc. of other bots)
    return !cmd.targetedToOtherBot && KNOWN_BOT_COMMANDS.has(cmd.command);
  }

  const expectedUsername = (knownBotUsername || getTelegramConfig().botUsername || "").toLowerCase();
  const text = (message.text || message.caption || "").toLowerCase();

  if (expectedUsername && text.includes(`@${expectedUsername}`)) {
    return true;
  }

  if (
    message.reply_to_message?.from?.is_bot &&
    message.reply_to_message.message_id !== message.message_thread_id
  ) {
    const repliedBot = (message.reply_to_message.from.username || "").toLowerCase();
    return Boolean(expectedUsername && repliedBot && repliedBot === expectedUsername);
  }

  return false;
}

const WEEKDAY_PATTERNS: Array<{ regex: RegExp; weekday: number }> = [
  { regex: /(?:^|\s)(?:у\s+|в\s+|на\s+)?(?:неділ[юяі]|нд|sunday|sun)(?=\s|,|$)/i, weekday: 0 },
  { regex: /(?:^|\s)(?:у\s+|в\s+|на\s+)?(?:понеділок|пн|monday|mon)(?=\s|,|$)/i, weekday: 1 },
  { regex: /(?:^|\s)(?:у\s+|в\s+|на\s+)?(?:вівторок|вт|tuesday|tue)(?=\s|,|$)/i, weekday: 2 },
  { regex: /(?:^|\s)(?:у\s+|в\s+|на\s+)?(?:серед[уа]|ср|wednesday|wed)(?=\s|,|$)/i, weekday: 3 },
  { regex: /(?:^|\s)(?:у\s+|в\s+|на\s+)?(?:четвер|чт|thursday|thu)(?=\s|,|$)/i, weekday: 4 },
  { regex: /(?:^|\s)(?:у\s+|в\s+|на\s+)?(?:п['’ʼ]?ятниц[юяі]|пт|friday|fri)(?=\s|,|$)/i, weekday: 5 },
  { regex: /(?:^|\s)(?:у\s+|в\s+|на\s+)?(?:субот[уа]|сб|saturday|sat)(?=\s|,|$)/i, weekday: 6 },
];

function deterministicParseQuickAdd(
  rawInput: string,
  now = new Date(),
  timeZone = DEFAULT_TIMEZONE
): ParsedQuickAddShoot {
  let remaining = rawInput.trim();
  const baseYmd = getZonedYmd(now, timeZone);
  let targetYmd: { year: number; month: number; day: number } = {
    year: baseYmd.year,
    month: baseYmd.month,
    day: baseYmd.day,
  };
  let hour = 10;
  let minute = 0;
  let price = 0;
  let currency: Currency = "EUR";

  // 1. Price + currency
  const priceMatch =
    remaining.match(/(?:^|\s)(\d+(?:[.,]\d{1,2})?)\s*(€|eur|євро|uah|грн|₴|usd|\$)(?=\s|,|$)/i) ||
    remaining.match(/(?:^|\s)(€|\$)\s*(\d+(?:[.,]\d{1,2})?)(?=\s|,|$)/i);

  if (priceMatch) {
    const rawNum = /^\d/.test(priceMatch[1]) ? priceMatch[1] : priceMatch[2];
    const rawCur = /^\d/.test(priceMatch[1]) ? priceMatch[2] : priceMatch[1];
    price = Number.parseFloat(rawNum.replace(",", ".")) || 0;
    const curLower = rawCur.toLowerCase();
    if (curLower === "uah" || curLower === "грн" || curLower === "₴") {
      currency = "UAH";
    } else if (curLower === "usd" || curLower === "$") {
      currency = "USD";
    } else {
      currency = "EUR";
    }
    remaining = remaining.replace(priceMatch[0], " ");
  }

  // 2. Time (e.g. "о 14:00", "14:30", "9.00")
  const timeMatch = remaining.match(/(?:^|\s)(?:о\s+|в\s+|at\s+)?([01]?\d|2[0-3])[:.]([0-5]\d)(?=\s|,|$)/i);
  if (timeMatch) {
    hour = Number.parseInt(timeMatch[1], 10);
    minute = Number.parseInt(timeMatch[2], 10);
    remaining = remaining.replace(timeMatch[0], " ");
  }

  // 3. Date (ISO, DD.MM.YYYY, DD.MM, relative, weekday)
  const isoDateMatch = remaining.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  const dotDateMatch = remaining.match(/\b([0-3]?\d)\.([01]?\d)(?:\.(20\d{2}))?\b/);

  if (isoDateMatch) {
    targetYmd = {
      year: Number.parseInt(isoDateMatch[1], 10),
      month: Number.parseInt(isoDateMatch[2], 10),
      day: Number.parseInt(isoDateMatch[3], 10),
    };
    remaining = remaining.replace(isoDateMatch[0], " ");
  } else if (dotDateMatch) {
    const day = Number.parseInt(dotDateMatch[1], 10);
    const month = Number.parseInt(dotDateMatch[2], 10);
    const year = dotDateMatch[3] ? Number.parseInt(dotDateMatch[3], 10) : baseYmd.year;
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      targetYmd = { year, month, day };
    }
    remaining = remaining.replace(dotDateMatch[0], " ");
  } else if (/(?:^|\s)(?:післязавтра|day after tomorrow)(?=\s|,|$)/i.test(remaining)) {
    targetYmd = addDaysToYmd(baseYmd, 2);
    remaining = remaining.replace(/(?:^|\s)(?:післязавтра|day after tomorrow)(?=\s|,|$)/i, " ");
  } else if (/(?:^|\s)(?:завтра|tomorrow)(?=\s|,|$)/i.test(remaining)) {
    targetYmd = addDaysToYmd(baseYmd, 1);
    remaining = remaining.replace(/(?:^|\s)(?:завтра|tomorrow)(?=\s|,|$)/i, " ");
  } else if (/(?:^|\s)(?:сьогодні|today)(?=\s|,|$)/i.test(remaining)) {
    targetYmd = baseYmd;
    remaining = remaining.replace(/(?:^|\s)(?:сьогодні|today)(?=\s|,|$)/i, " ");
  } else {
    for (const wp of WEEKDAY_PATTERNS) {
      const m = remaining.match(wp.regex);
      if (m) {
        let delta = (wp.weekday - baseYmd.weekday + 7) % 7;
        if (delta === 0) delta = 7;
        targetYmd = addDaysToYmd(baseYmd, delta);
        remaining = remaining.replace(m[0], " ");
        break;
      }
    }
  }

  // 4. Client ("з Оленою", "для Катерини")
  let clientName = "Новий клієнт";
  const clientMatch = remaining.match(
    /(?:^|\s)(?:з|зі|для|with|for)\s+([А-ЯІЇЄҐA-Z][А-ЯІЇЄҐа-яіїєґ'’ʼA-Za-z-]+(?:\s+[А-ЯІЇЄҐA-Z][А-ЯІЇЄҐа-яіїєґ'’ʼA-Za-z-]+)?)/
  );
  if (clientMatch) {
    clientName = clientMatch[1].trim();
    remaining = remaining.replace(clientMatch[0], " ");
  }

  // 5. Location ("в Кельні", "у студії Lumina", "at ...")
  let locationName = "";
  const locationMatch = remaining.match(
    /(?:^|\s)(?:в|у|на|at|in)\s+([^,;]+?)(?=\s*(?:,|$|\s+(?:з|для|о|в|на|\d)))/i
  );
  if (locationMatch) {
    locationName = locationMatch[1].trim();
    remaining = remaining.replace(locationMatch[0], " ");
  }

  const cleanedTitle = remaining
    .replace(/[,;]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const title =
    cleanedTitle.length >= 2
      ? cleanedTitle.charAt(0).toUpperCase() + cleanedTitle.slice(1)
      : clientName !== "Новий клієнт"
        ? `Зйомка — ${clientName}`
        : "Нова зйомка";

  const startTime = makeZonedDate(
    targetYmd.year,
    targetYmd.month,
    targetYmd.day,
    hour,
    minute,
    timeZone
  );
  const endTime = new Date(startTime.getTime() + 2 * 60 * 60 * 1000);

  return {
    title,
    clientName,
    locationName: locationName || "Уточнити локацію",
    startTime,
    endTime,
    price,
    currency,
    shootType: "Фотозйомка",
  };
}

export async function parseQuickAddShootText(
  rawInput: string,
  now = new Date(),
  explicitTimeZone?: string
): Promise<ParsedQuickAddShoot> {
  const timeZone = explicitTimeZone || (await getStudioTimezone());
  const fallback = deterministicParseQuickAdd(rawInput, now, timeZone);
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (!geminiKey) {
    return fallback;
  }

  try {
    const prompt = `Extract photoshoot booking fields as strict JSON from this Ukrainian/English message. Today (${timeZone}) is ${now.toISOString()}.
Input: ${JSON.stringify(rawInput)}
Return JSON object with keys: title (string), clientName (string), locationName (string), startIso (ISO 8601 with timezone offset for ${timeZone}), price (number), currency ("EUR" | "UAH" | "USD"), shootType (string).`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
        signal: AbortSignal.timeout(5000),
      }
    );

    if (!res.ok) return fallback;
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return fallback;

    const parsed = JSON.parse(text) as Partial<{
      title: string;
      clientName: string;
      locationName: string;
      startIso: string;
      price: number;
      currency: Currency;
      shootType: string;
    }>;

    const parsedStart = parsed.startIso
      ? parseStudioDateInput(parsed.startIso, timeZone) ?? fallback.startTime
      : fallback.startTime;
    const validStart = Number.isNaN(parsedStart.getTime()) ? fallback.startTime : parsedStart;

    return {
      title: parsed.title?.trim() || fallback.title,
      clientName: parsed.clientName?.trim() || fallback.clientName,
      locationName: parsed.locationName?.trim() || fallback.locationName,
      startTime: validStart,
      endTime: new Date(validStart.getTime() + 2 * 60 * 60 * 1000),
      price: typeof parsed.price === "number" && parsed.price >= 0 ? parsed.price : fallback.price,
      currency:
        parsed.currency === "UAH" || parsed.currency === "USD" || parsed.currency === "EUR"
          ? parsed.currency
          : fallback.currency,
      shootType: parsed.shootType?.trim() || fallback.shootType,
    };
  } catch {
    return fallback;
  }
}

function formatZonedIsoMinutes(date: Date, timeZone = DEFAULT_TIMEZONE): string {
  const ymd = getZonedYmd(date, timeZone);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const h = parts.find((p) => p.type === "hour")?.value || "10";
  const m = parts.find((p) => p.type === "minute")?.value || "00";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${ymd.year}-${pad(ymd.month)}-${pad(ymd.day)} ${h}:${m}`;
}

export function formatQuickAddDraftHtml(draft: ParsedQuickAddShoot): string {
  const dateLabel = formatZonedIsoMinutes(draft.startTime);
  return [
    `🎬 <b>Чернетка нової зйомки</b>`,
    ``,
    `📌 <b>Назва:</b> ${escapeTelegramHtml(draft.title)}`,
    `👤 <b>Клієнт:</b> ${escapeTelegramHtml(draft.clientName)}`,
    `📅 <b>Дата:</b> ${escapeTelegramHtml(dateLabel)}`,
    `📍 <b>Локація:</b> ${escapeTelegramHtml(draft.locationName)}`,
    `💶 <b>Гонорар:</b> ${draft.price} ${draft.currency}`,
    ``,
    `Підтвердити створення в PhotoFlow?`,
  ].join("\n");
}

export function parseQuickAddDraftFromMessageText(text: string): ParsedQuickAddShoot | null {
  const lines = text.split(/\r?\n/);
  const getField = (prefix: string) => {
    const line = lines.find((l) => l.startsWith(prefix));
    return line ? line.slice(prefix.length).trim() : "";
  };

  const title = getField("📌 Назва:");
  const clientName = getField("👤 Клієнт:") || "Новий клієнт";
  const dateRaw = getField("📅 Дата:");
  const locationName = getField("📍 Локація:");
  const feeRaw = getField("💶 Гонорар:");

  if (!title || !dateRaw) return null;

  const dateMatch = dateRaw.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})$/);
  if (!dateMatch) return null;

  const startTime = makeZonedDate(
    Number.parseInt(dateMatch[1], 10),
    Number.parseInt(dateMatch[2], 10),
    Number.parseInt(dateMatch[3], 10),
    Number.parseInt(dateMatch[4], 10),
    Number.parseInt(dateMatch[5], 10)
  );
  const endTime = new Date(startTime.getTime() + 2 * 60 * 60 * 1000);

  const feeMatch = feeRaw.match(/(\d+(?:[.,]\d+)?)\s*(EUR|UAH|USD)/i);
  const price = feeMatch ? Number.parseFloat(feeMatch[1].replace(",", ".")) : 0;
  const currency = (feeMatch ? feeMatch[2].toUpperCase() : "EUR") as Currency;

  return {
    title,
    clientName,
    locationName: locationName === "Уточнити локацію" ? "" : locationName,
    startTime,
    endTime,
    price,
    currency,
    shootType: "Фотозйомка",
  };
}

export interface ParsedQuickAddLead {
  title: string;
  clientName: string;
  phone: string | null;
  email: string | null;
  instagram: string | null;
  telegram: string | null;
  facebook: string | null;
  language: string | null;
  estimatedPrice: number | null;
  currency: Currency;
  desiredDate: string | null;
  notes: string | null;
}

export function formatQuickAddLeadHtml(draft: ParsedQuickAddLead): string {
  const lines = [
    `⚡ <b>Чернетка нового ліда</b>`,
    ``,
    `📌 <b>Запит:</b> ${escapeTelegramHtml(draft.title)}`,
    `👤 <b>Клієнт:</b> ${escapeTelegramHtml(draft.clientName)}`,
  ];
  if (draft.phone) lines.push(`📱 <b>Телефон:</b> ${escapeTelegramHtml(draft.phone)}`);
  if (draft.email) lines.push(`✉️ <b>Email:</b> ${escapeTelegramHtml(draft.email)}`);
  if (draft.instagram) lines.push(`📸 <b>Instagram:</b> ${escapeTelegramHtml(draft.instagram)}`);
  if (draft.telegram) lines.push(`💬 <b>Telegram:</b> ${escapeTelegramHtml(draft.telegram)}`);
  if (draft.facebook) lines.push(`📘 <b>Facebook:</b> ${escapeTelegramHtml(draft.facebook)}`);
  if (draft.language) lines.push(`🌐 <b>Мова:</b> ${escapeTelegramHtml(draft.language)}`);
  if (draft.desiredDate) lines.push(`📅 <b>Бажана дата:</b> ${escapeTelegramHtml(draft.desiredDate)}`);
  if (draft.estimatedPrice !== null) {
    lines.push(`💶 <b>Бюджет:</b> ${draft.estimatedPrice} ${draft.currency}`);
  }
  if (draft.notes) lines.push(`📝 <b>Нотатки:</b> ${escapeTelegramHtml(draft.notes)}`);
  lines.push(``, `Підтвердити додавання у воронку CRM?`);
  return lines.join("\n");
}

export function parseQuickAddLeadFromMessageText(text: string): ParsedQuickAddLead | null {
  const lines = text.split(/\r?\n/);
  const getField = (prefix: string) => {
    const line = lines.find((l) => l.startsWith(prefix));
    return line ? line.slice(prefix.length).trim() : "";
  };

  const title = getField("📌 Запит:");
  const clientName = getField("👤 Клієнт:") || "Новий клієнт";
  if (!title) return null;

  const feeRaw = getField("💶 Бюджет:");
  const feeMatch = feeRaw.match(/(\d+(?:[.,]\d+)?)\s*(EUR|UAH|USD)/i);
  const estimatedPrice = feeMatch ? Number.parseFloat(feeMatch[1].replace(",", ".")) : null;
  const currency = (feeMatch ? feeMatch[2].toUpperCase() : "EUR") as Currency;

  const dateRaw = getField("📅 Бажана дата:");
  const desiredDate = /^\d{4}-\d{2}-\d{2}$/.test(dateRaw) ? dateRaw : null;

  return {
    title,
    clientName,
    phone: getField("📱 Телефон:") || null,
    email: getField("✉️ Email:") || null,
    instagram: getField("📸 Instagram:") || null,
    telegram: getField("💬 Telegram:") || null,
    facebook: getField("📘 Facebook:") || null,
    language: getField("🌐 Мова:") || null,
    estimatedPrice,
    currency,
    desiredDate,
    notes: getField("📝 Нотатки:") || null,
  };
}

async function resolveStudioTelegramTarget(studioId = "default"): Promise<{
  chatId: string;
  threadId?: number;
} | null> {
  const config = getTelegramConfig();
  if (!config.botToken) return null;

  const settings = await db.studioSettings.findUnique({
    where: { studioId },
    select: { telegramChatId: true, telegramThreadId: true },
  });

  if (settings?.telegramChatId?.trim()) {
    return {
      chatId: settings.telegramChatId.trim(),
      threadId: settings.telegramThreadId ?? undefined,
    };
  }

  if (studioId === "default" && config.chatId) {
    return { chatId: config.chatId, threadId: config.threadId };
  }

  return null;
}

export async function notifyNewStudioRegistered(params: {
  studioId: string;
  studioName: string;
  slug: string;
  ownerName: string;
  email: string;
  phone?: string | null;
  telegramHandle?: string | null;
  note?: string | null;
}): Promise<void> {
  try {
    const { appUrl, configured } = getTelegramConfig();
    if (!configured) return;

    const lines = [
      `🆕 <b>Нова заявка на реєстрацію студії!</b>`,
      `🏢 <b>Студія:</b> ${escapeTelegramHtml(params.studioName)} (<code>${escapeTelegramHtml(params.slug)}</code>)`,
      `👤 <b>Власник:</b> ${escapeTelegramHtml(params.ownerName)}`,
      `✉️ <b>Email:</b> ${escapeTelegramHtml(params.email)}`,
      params.phone ? `📞 <b>Телефон:</b> ${escapeTelegramHtml(params.phone)}` : null,
      params.telegramHandle ? `💬 <b>Telegram:</b> ${escapeTelegramHtml(params.telegramHandle)}` : null,
      params.note ? `📝 <b>Коментар:</b> ${escapeTelegramHtml(params.note)}` : null,
      `\n⏳ Статус: <b>Очікує аппруву</b>`,
      `<a href="${appUrl}/superadmin">Відкрити панель SuperAdmin →</a>`,
    ].filter(Boolean);

    await sendTelegramMessage(lines.join("\n"));
  } catch (error) {
    console.error("Telegram new studio alert failed:", error);
  }
}

export async function notifyCrewConfirmed(params: {
  studioId?: string;
  shootId: string;
  shootTitle: string;
  startTime: Date;
  contractorName: string;
  role: string;
}): Promise<void> {
  try {
    const { appUrl } = getTelegramConfig();
    const target = await resolveStudioTelegramTarget(params.studioId);
    if (!target) return;

    const msg = [
      `✅ <b>Підрядник підтвердив участь</b>`,
      `🎬 ${escapeTelegramHtml(params.shootTitle)}`,
      `👷 ${escapeTelegramHtml(params.contractorName)} (${escapeTelegramHtml(params.role)})`,
      `📅 ${escapeTelegramHtml(formatDateTimeUk(params.startTime))}`,
      `<a href="${appUrl}/shoots/${params.shootId}">Відкрити зйомку →</a>`,
    ].join("\n");

    await sendTelegramMessage(msg, target);
  } catch (error) {
    console.error("Telegram crew confirmation alert failed:", error);
  }
}

export async function notifyProofingSubmitted(params: {
  studioId?: string;
  shootId: string;
  shootTitle: string;
  clientName: string;
  totalImages: number;
  favoritesCount: number;
  retouchCount: number;
  printCount: number;
  photobookCount: number;
  deleteCount?: number;
  commentsCount?: number;
}): Promise<void> {
  try {
    const { appUrl } = getTelegramConfig();
    const target = await resolveStudioTelegramTarget(params.studioId);
    if (!target) return;

    const lines = [
      `🎉 <b>Клієнт завершив відбір фото!</b>`,
      `🎬 ${escapeTelegramHtml(params.shootTitle)} (${escapeTelegramHtml(params.clientName)})`,
      `🖼 Всього кадрів: ${params.totalImages}`,
      `• ❤️ Обране: <b>${params.favoritesCount}</b>`,
      `• ✨ На ретуш: <b>${params.retouchCount}</b>`,
      `• 🖨 На друк: <b>${params.printCount}</b>`,
      `• 📖 У фотокнигу: <b>${params.photobookCount}</b>`,
      ...(params.deleteCount && params.deleteCount > 0
        ? [`• 🗑 На видалення: <b>${params.deleteCount}</b>`]
        : []),
      ...(params.commentsCount && params.commentsCount > 0
        ? [`• 💬 Коментарів до кадрів: <b>${params.commentsCount}</b>`]
        : []),
      `<a href="${appUrl}/shoots/${params.shootId}">Відкрити списки та коментарі в PhotoFlow →</a>`,
    ];

    await sendTelegramMessage(lines.join("\n"), target);
  } catch (error) {
    console.error("Telegram proofing submitted alert failed:", error);
  }
}

export async function notifyModelReleaseSigned(params: {
  studioId?: string;
  shootId: string;
  shootTitle: string;
  signerName: string;
}): Promise<void> {
  try {
    const { appUrl } = getTelegramConfig();
    const target = await resolveStudioTelegramTarget(params.studioId);
    if (!target) return;

    const msg = [
      `✍️ <b>Model Release підписано</b>`,
      `🎬 ${escapeTelegramHtml(params.shootTitle)}`,
      `👤 Підписант: <b>${escapeTelegramHtml(params.signerName)}</b>`,
      `<a href="${appUrl}/shoots/${params.shootId}">Перевірити документ →</a>`,
    ].join("\n");

    await sendTelegramMessage(msg, target);
  } catch (error) {
    console.error("Telegram model release alert failed:", error);
  }
}

export async function notifyNewLead(params: {
  studioId?: string;
  leadId: string;
  title: string;
  clientName: string;
  source?: string | null;
  estimatedPrice?: number | null;
  currency: Currency;
}): Promise<void> {
  try {
    const { appUrl } = getTelegramConfig();
    const target = await resolveStudioTelegramTarget(params.studioId);
    if (!target) return;

    const budget =
      typeof params.estimatedPrice === "number" && params.estimatedPrice > 0
        ? formatMoney(params.estimatedPrice, params.currency)
        : "не вказано";

    const msg = [
      `⚡ <b>Новий лід у CRM</b>`,
      `📌 ${escapeTelegramHtml(params.title)}`,
      `👤 Клієнт: ${escapeTelegramHtml(params.clientName)}`,
      `🌐 Джерело: ${escapeTelegramHtml(params.source || "Вебсайт")} · Бюджет: ${escapeTelegramHtml(budget)}`,
      `<a href="${appUrl}/leads">Відкрити воронку лідів →</a>`,
    ].join("\n");

    await sendTelegramMessage(msg, target);
  } catch (error) {
    console.error("Telegram new lead alert failed:", error);
  }
}

export async function transcribeTelegramVoice(
  fileId: string,
  mimeType = "audio/ogg"
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const { botToken } = getTelegramConfig();
  if (!botToken) {
    return { ok: false, error: "TELEGRAM_BOT_TOKEN не налаштовано" };
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (!geminiKey && !openaiKey) {
    return {
      ok: false,
      error:
        "Для розпізнавання голосових додайте GEMINI_API_KEY або OPENAI_API_KEY у змінні середовища Vercel.",
    };
  }

  try {
    const fileRes = await callTelegramApi<{ file_path?: string; file_size?: number }>(
      "getFile",
      { file_id: fileId }
    );
    const filePath = fileRes.result?.file_path;
    if (!fileRes.ok || !filePath) {
      return { ok: false, error: "Не вдалося отримати аудіофайл із Telegram" };
    }
    if (fileRes.result?.file_size && fileRes.result.file_size > 12 * 1024 * 1024) {
      return { ok: false, error: "Голосове повідомлення занадто велике (макс. 12 МБ)" };
    }

    const audioRes = await fetch(
      `${TELEGRAM_API_BASE}/file/bot${botToken}/${filePath}`,
      { signal: AbortSignal.timeout(15000) }
    );
    if (!audioRes.ok) {
      return { ok: false, error: "Помилка завантаження голосового з Telegram" };
    }
    const audioBuf = Buffer.from(await audioRes.arrayBuffer());

    if (geminiKey) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: "Transcribe this voice message verbatim in its original language (Ukrainian, German, English, or Russian). Return ONLY the plain transcript text without quotes or commentary.",
                  },
                  {
                    inline_data: {
                      mime_type: mimeType || "audio/ogg",
                      data: audioBuf.toString("base64"),
                    },
                  },
                ],
              },
            ],
          }),
          signal: AbortSignal.timeout(20000),
        }
      );

      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const transcript = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (transcript) {
          return { ok: true, text: transcript };
        }
      }
    }

    if (openaiKey) {
      const form = new FormData();
      form.append(
        "file",
        new Blob([audioBuf], { type: mimeType || "audio/ogg" }),
        "voice.ogg"
      );
      form.append("model", "whisper-1");

      const oaiRes = await fetch("https://api.openai.com/v1/audio/transcriptions", {
        method: "POST",
        headers: { Authorization: `Bearer ${openaiKey}` },
        body: form,
        signal: AbortSignal.timeout(20000),
      });
      if (oaiRes.ok) {
        const oaiJson = (await oaiRes.json()) as { text?: string };
        if (oaiJson.text?.trim()) {
          return { ok: true, text: oaiJson.text.trim() };
        }
      }
    }

    return { ok: false, error: "Не вдалося розпізнати голос" };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Помилка розпізнавання голосу",
    };
  }
}

export async function notifyBriefSubmitted(params: {
  studioId?: string;
  clientName: string;
  language: string;
  shootType?: string | null;
  desiredDate?: Date | null;
  preferredSlot?: string | null;
  dateInsight?: string | null;
  location?: string | null;
  budget?: string | null;
  facebook?: string | null;
}): Promise<void> {
  try {
    const { appUrl } = getTelegramConfig();
    const target = await resolveStudioTelegramTarget(params.studioId);
    if (!target) return;

    const lines = [
      `📝 <b>Новий онлайн-бріф з сайту (${escapeTelegramHtml(params.language.toUpperCase())})!</b>`,
      `👤 Клієнт: <b>${escapeTelegramHtml(params.clientName)}</b>`,
      params.shootType ? `📷 Тип: ${escapeTelegramHtml(params.shootType)}` : null,
      params.desiredDate
        ? `📅 Бажана дата: ${escapeTelegramHtml(formatZonedDateUk(params.desiredDate))}${params.preferredSlot ? ` (${escapeTelegramHtml(params.preferredSlot)})` : ""}`
        : params.preferredSlot
          ? `🕒 Бажаний час: ${escapeTelegramHtml(params.preferredSlot)}`
          : null,
      params.dateInsight ? `🗓 ${escapeTelegramHtml(params.dateInsight)}` : null,
      params.location ? `📍 Локація: ${escapeTelegramHtml(params.location)}` : null,
      params.budget ? `💶 Бюджет: ${escapeTelegramHtml(params.budget)}` : null,
      params.facebook ? `📘 Facebook: ${escapeTelegramHtml(params.facebook)}` : null,
      `<a href="${appUrl}/leads">Відкрити новий лід у CRM →</a>`,
    ].filter(Boolean);

    await sendTelegramMessage(lines.join("\n"), target);
  } catch (error) {
    console.error("Telegram brief alert failed:", error);
  }
}

export async function notifyQuoteAccepted(params: {
  studioId?: string;
  quoteTitle: string;
  clientName: string;
  totalAmount: number;
  currency: Currency;
  accepted: boolean;
  comment?: string | null;
}): Promise<void> {
  try {
    const { appUrl } = getTelegramConfig();
    const target = await resolveStudioTelegramTarget(params.studioId);
    if (!target) return;

    const header = params.accepted
      ? "✅ <b>Клієнт підтвердив пропозицію!</b>"
      : "❌ <b>Клієнт відхилив пропозицію</b>";

    const lines = [
      header,
      `📄 ${escapeTelegramHtml(params.quoteTitle)}`,
      `👤 Клієнт: <b>${escapeTelegramHtml(params.clientName)}</b>`,
      `💶 Сума: <b>${escapeTelegramHtml(formatMoney(params.totalAmount, params.currency))}</b>`,
    ];
    if (params.comment?.trim()) {
      lines.push(`💬 Коментар: ${escapeTelegramHtml(params.comment.trim())}`);
    }
    lines.push(`<a href="${appUrl}/offers">Відкрити пропозиції →</a>`);

    await sendTelegramMessage(lines.join("\n"), target);
  } catch (error) {
    console.error("Telegram quote alert failed:", error);
  }
}

function formatZonedDateUk(date: Date, timeZone = DEFAULT_TIMEZONE): string {
  return new Intl.DateTimeFormat("uk-UA", {
    timeZone,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatZonedDateTimeUk(date: Date, timeZone = DEFAULT_TIMEZONE): string {
  return new Intl.DateTimeFormat("uk-UA", {
    timeZone,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export async function buildDailyDigestHtml(
  now = new Date(),
  timeZone = DEFAULT_TIMEZONE,
  digestPrefs?: {
    studioId?: string;
    studioName?: string;
    deliveryReminderEnabled?: boolean;
    deliveryReminderDaysBefore?: number;
    crewReminderDaysBefore?: number;
  }
): Promise<string> {
  const { appUrl } = getTelegramConfig();
  const studioId = digestPrefs?.studioId ?? "default";
  const deliveryEnabled = digestPrefs?.deliveryReminderEnabled ?? true;
  const deliveryDays = Math.max(0, digestPrefs?.deliveryReminderDaysBefore ?? 2);
  const crewDays = Math.max(1, digestPrefs?.crewReminderDaysBefore ?? 3);

  const todayYmd = getZonedYmd(now, timeZone);
  const startOfToday = makeZonedDate(todayYmd.year, todayYmd.month, todayYmd.day, 0, 0, timeZone);
  const tomorrowYmd = addDaysToYmd(todayYmd, 1);
  const endOfToday = makeZonedDate(tomorrowYmd.year, tomorrowYmd.month, tomorrowYmd.day, 0, 0, timeZone);
  const dayAfterYmd = addDaysToYmd(todayYmd, 2);
  const endOfTomorrow = makeZonedDate(dayAfterYmd.year, dayAfterYmd.month, dayAfterYmd.day, 0, 0, timeZone);
  const deadlineYmd = addDaysToYmd(todayYmd, deliveryDays + 1);
  const deadlineCutoff = makeZonedDate(deadlineYmd.year, deadlineYmd.month, deadlineYmd.day, 0, 0, timeZone);
  const crewCutoffYmd = addDaysToYmd(todayYmd, crewDays + 1);
  const crewCutoff = makeZonedDate(crewCutoffYmd.year, crewCutoffYmd.month, crewCutoffYmd.day, 0, 0, timeZone);

  const [todayShoots, tomorrowShoots, dueShoots, unconfirmedCrew, dueLeads] = await Promise.all([
    db.shoot.findMany({
      where: {
        studioId,
        startTime: { gte: startOfToday, lt: endOfToday },
        status: { not: "CANCELLED" },
      },
      orderBy: { startTime: "asc" },
      include: { client: { select: { name: true } } },
    }),
    db.shoot.findMany({
      where: {
        studioId,
        startTime: { gte: endOfToday, lt: endOfTomorrow },
        status: { not: "CANCELLED" },
      },
      orderBy: { startTime: "asc" },
      include: { client: { select: { name: true } } },
    }),
    deliveryEnabled
      ? db.shoot.findMany({
          where: {
            studioId,
            deliveryDeadline: { lte: deadlineCutoff },
            status: { notIn: ["DELIVERED", "CANCELLED"] },
          },
          orderBy: { deliveryDeadline: "asc" },
          take: 8,
          include: { client: { select: { name: true } } },
        })
      : Promise.resolve([]),
    db.shootContractor.findMany({
      where: {
        isConfirmed: false,
        shoot: {
          studioId,
          startTime: { gte: startOfToday, lte: crewCutoff },
          status: { not: "CANCELLED" },
        },
      },
      include: {
        contractor: { select: { name: true } },
        shoot: { select: { id: true, title: true, startTime: true } },
      },
    }),
    db.lead.findMany({
      where: {
        studioId,
        nextActionAt: { lte: endOfToday },
        status: { notIn: ["COMPLETED", "LOST"] },
      },
      orderBy: { nextActionAt: "asc" },
      take: 6,
      include: { client: { select: { name: true } } },
    }),
  ]);

  const titlePrefix = digestPrefs?.studioName
    ? `☀️ <b>Дайджест ${escapeTelegramHtml(digestPrefs.studioName)}</b>`
    : `☀️ <b>Дайджест PhotoFlow</b>`;
  const sections: string[] = [
    `${titlePrefix} (${escapeTelegramHtml(formatZonedDateUk(now, timeZone))})`,
  ];

  if (todayShoots.length > 0) {
    sections.push(
      `\n🎬 <b>Зйомки сьогодні (${todayShoots.length}):</b>\n` +
        todayShoots
          .map(
            (s) =>
              `• <a href="${appUrl}/shoots/${s.id}">${escapeTelegramHtml(s.title)}</a> — ${escapeTelegramHtml(formatZonedDateTimeUk(s.startTime, timeZone))} (${escapeTelegramHtml(s.client.name)})`
          )
          .join("\n")
    );
  } else {
    sections.push(`\n🎬 <b>Зйомки сьогодні:</b> не заплановано.`);
  }

  if (tomorrowShoots.length > 0) {
    sections.push(
      `\n🗓 <b>Заплановано на завтра (${tomorrowShoots.length}):</b>\n` +
        tomorrowShoots
          .map(
            (s) =>
              `• <a href="${appUrl}/shoots/${s.id}">${escapeTelegramHtml(s.title)}</a> — ${escapeTelegramHtml(formatZonedDateTimeUk(s.startTime, timeZone))} (${escapeTelegramHtml(s.client.name)})`
          )
          .join("\n")
    );
  }

  if (dueShoots.length > 0) {
    sections.push(
      `\n⏰ <b>Дедлайни здачі (до ${escapeTelegramHtml(formatZonedDateUk(deadlineCutoff, timeZone))}):</b>\n` +
        dueShoots
          .map((s) => {
            const overdue = s.deliveryDeadline && s.deliveryDeadline < startOfToday;
            const prefix = overdue ? "🔴" : "🟡";
            return `${prefix} <a href="${appUrl}/shoots/${s.id}">${escapeTelegramHtml(s.title)}</a> — до ${escapeTelegramHtml(s.deliveryDeadline ? formatZonedDateUk(s.deliveryDeadline, timeZone) : "—")}`;
          })
          .join("\n")
    );
  }

  if (unconfirmedCrew.length > 0) {
    sections.push(
      `\n⚠️ <b>Очікують підтвердження команди:</b>\n` +
        unconfirmedCrew
          .slice(0, 6)
          .map(
            (item) =>
              `• ${escapeTelegramHtml(item.contractor.name)} (${escapeTelegramHtml(item.role)}) — <a href="${appUrl}/shoots/${item.shoot.id}">${escapeTelegramHtml(item.shoot.title)}</a>`
          )
          .join("\n")
    );
  }

  if (dueLeads.length > 0) {
    sections.push(
      `\n📞 <b>Заплановані контакти в CRM (${dueLeads.length}):</b>\n` +
        dueLeads
          .map((lead) => {
            const client = lead.client?.name ? ` (${lead.client.name})` : "";
            const note = lead.nextActionNote ? ` — ${lead.nextActionNote}` : "";
            return `• <a href="${appUrl}/leads">${escapeTelegramHtml(lead.title)}</a>${escapeTelegramHtml(client)}${escapeTelegramHtml(note)}`;
          })
          .join("\n")
    );
  }

  sections.push(`\n<a href="${appUrl}/">Відкрити PhotoFlow →</a>`);
  return sections.join("\n");
}

function formatTimeUntil(target: Date, now: Date): string {
  const diffMinutes = Math.max(1, Math.round((target.getTime() - now.getTime()) / 60000));
  if (diffMinutes < 90) return `через ${diffMinutes} хв`;
  const hours = Math.round(diffMinutes / 60);
  return `через ${hours} год`;
}

export async function runTelegramSchedulerTick(options?: {
  forceDigest?: boolean;
  studioId?: string;
}): Promise<{
  ok: boolean;
  digestSent: boolean;
  remindersSent: number;
  localTime: string;
  ymd: string;
  digestTime: string;
  digestTimezone: string;
  error?: string;
}> {
  const config = getTelegramConfig();
  if (!config.botToken) {
    return {
      ok: false,
      digestSent: false,
      remindersSent: 0,
      localTime: "00:00",
      ymd: "",
      digestTime: "08:00",
      digestTimezone: DEFAULT_TIMEZONE,
      error: "TELEGRAM_BOT_TOKEN не налаштовано",
    };
  }

  const studios = options?.studioId
    ? await db.studio.findMany({
        where: { id: options.studioId },
        include: { settings: true },
      })
    : await db.studio.findMany({
        where: { status: "APPROVED" },
        include: { settings: true },
      });

  const now = new Date();
  await autoAdvancePastPlannedShoots(options?.studioId);
  let totalDigestSent = false;
  let totalRemindersSent = 0;
  let primaryStats = {
    localTime: getZonedClock(now, DEFAULT_TIMEZONE).hhmm,
    ymd: getZonedClock(now, DEFAULT_TIMEZONE).ymdString,
    digestTime: "08:00",
    digestTimezone: DEFAULT_TIMEZONE,
  };
  let primaryError: string | undefined;

  for (const studio of studios) {
    const settings =
      studio.settings ??
      (await db.studioSettings.upsert({
        where: { studioId: studio.id },
        create: { studioId: studio.id, businessName: studio.name },
        update: {},
      }));

    const timeZone = settings.digestTimezone || DEFAULT_TIMEZONE;
    const { ymdString, hhmm } = getZonedClock(now, timeZone);
    if (studio.id === (options?.studioId ?? "default")) {
      primaryStats = {
        localTime: hhmm,
        ymd: ymdString,
        digestTime: settings.digestTime,
        digestTimezone: timeZone,
      };
    }

    const target = await resolveStudioTelegramTarget(studio.id);
    if (!target) {
      if (studio.id === (options?.studioId ?? "default")) {
        primaryError = "Telegram Chat ID не налаштовано для студії";
      }
      continue;
    }

    const shouldSendScheduledDigest =
      settings.digestEnabled &&
      hhmm >= settings.digestTime &&
      settings.lastDigestDate !== ymdString;

    if (options?.forceDigest || shouldSendScheduledDigest) {
      const html = await buildDailyDigestHtml(now, timeZone, {
        studioId: studio.id,
        studioName: settings.businessName || studio.name,
        deliveryReminderEnabled: settings.deliveryReminderEnabled,
        deliveryReminderDaysBefore: settings.deliveryReminderDaysBefore,
        crewReminderDaysBefore: settings.crewReminderDaysBefore,
      });
      const sent = await sendTelegramMessage(html, {
        ...target,
        replyMarkup: {
          inline_keyboard: [
            [
              { text: "📋 Активні ліди", callback_data: "dg:leads" },
              { text: "⏰ Дедлайни здачі", callback_data: "dg:deadlines" },
            ],
          ],
        },
      });
      if (!sent.ok) {
        if (studio.id === (options?.studioId ?? "default")) {
          primaryError = sent.description || "Не вдалося надіслати дайджест";
        }
        continue;
      }
      totalDigestSent = true;
      if (!options?.forceDigest) {
        await db.studioSettings.update({
          where: { studioId: studio.id },
          data: { lastDigestDate: ymdString },
        });
      }
    }

    const isQuietHours =
      settings.quietHoursEnabled &&
      isTimeInQuietHours(hhmm, settings.quietHoursStart, settings.quietHoursEnd);
    const isEveningWindow = isTimeInEveningWindow(
      hhmm,
      settings.eveningReminderStart,
      settings.quietHoursEnabled,
      settings.quietHoursStart,
      settings.quietHoursEnd
    );

    if (!options?.forceDigest && settings.shootReminderEnabled && !isQuietHours) {
      const baseWindowEnd = new Date(
        now.getTime() + Math.max(1, settings.shootReminderHoursBefore) * 3600_000
      );
      const todayYmd = getZonedYmd(now, timeZone);
      const tomorrowYmd = addDaysToYmd(todayYmd, 1);
      const dayAfterYmd = addDaysToYmd(todayYmd, 2);
      const tomorrowYmdStr = `${tomorrowYmd.year}-${String(tomorrowYmd.month).padStart(2, "0")}-${String(tomorrowYmd.day).padStart(2, "0")}`;
      const endOfTomorrow = makeZonedDate(
        dayAfterYmd.year,
        dayAfterYmd.month,
        dayAfterYmd.day,
        0,
        0,
        timeZone
      );

      const windowEnd =
        isEveningWindow && endOfTomorrow.getTime() > baseWindowEnd.getTime()
          ? endOfTomorrow
          : baseWindowEnd;

      const upcomingShoots = await db.shoot.findMany({
        where: {
          studioId: studio.id,
          status: { notIn: ["CANCELLED", "DELIVERED"] },
          reminderSentAt: null,
          startTime: { gte: now, lte: windowEnd },
        },
        orderBy: { startTime: "asc" },
        take: 10,
        include: {
          client: { select: { name: true } },
          crew: { select: { isConfirmed: true } },
        },
      });

      for (const shoot of upcomingShoots) {
        const crewTotal = shoot.crew.length;
        const crewConfirmed = shoot.crew.filter((c) => c.isConfirmed).length;
        const shootYmdStr = getZonedClock(shoot.startTime, timeZone).ymdString;
        const isTomorrow = shootYmdStr === tomorrowYmdStr;
        const headline = isTomorrow
          ? `⏰ <b>Нагадування: завтра зйомка (${escapeTelegramHtml(formatTimeUntil(shoot.startTime, now))})</b>`
          : `⏰ <b>Нагадування про зйомку (${escapeTelegramHtml(formatTimeUntil(shoot.startTime, now))})</b>`;

        const lines = [
          headline,
          `🎬 <b>${escapeTelegramHtml(shoot.title)}</b>`,
          `📅 ${escapeTelegramHtml(formatZonedDateTimeUk(shoot.startTime, timeZone))}`,
          `👤 Клієнт: ${escapeTelegramHtml(shoot.client.name)}`,
        ];
        if (shoot.locationName) {
          lines.push(`📍 Локація: ${escapeTelegramHtml(shoot.locationName)}`);
        }
        if (crewTotal > 0) {
          lines.push(`👷 Команда: ${crewConfirmed}/${crewTotal} підтвердили`);
        }
        lines.push(`<a href="${config.appUrl}/shoots/${shoot.id}">Відкрити зйомку →</a>`);

        const sent = await sendTelegramMessage(lines.join("\n"), {
          ...target,
          replyMarkup: {
            inline_keyboard: [
              [
                { text: "✅ Відзнято", callback_data: `sh:shot:${shoot.id}` },
                { text: "📦 Здано", callback_data: `sh:delivered:${shoot.id}` },
              ],
              [
                {
                  text: "⏳ Дедлайн +2 дні",
                  callback_data: `sh:plus2d:${shoot.id}`,
                },
              ],
            ],
          },
        });
        if (sent.ok) {
          totalRemindersSent += 1;
          await db.shoot.update({
            where: { id: shoot.id },
            data: { reminderSentAt: now },
          });
        }
      }

      // Gift certificate 14-day expiry reminder
      const in14Days = new Date(now.getTime() + 14 * 86_400_000);
      const expiringCerts = await db.giftCertificate.findMany({
        where: {
          studioId: studio.id,
          redeemedShootId: null,
          reminderSentAt: null,
          expiresAt: { gte: now, lte: in14Days },
        },
        take: 5,
      });

      for (const cert of expiringCerts) {
        const msg = [
          `🎁 <b>Нагадування: спливає термін дії сертифіката</b>`,
          `🏷 Код: <code>${escapeTelegramHtml(cert.code)}</code>`,
          `👤 Отримувач: <b>${escapeTelegramHtml(cert.recipientName)}</b> (від ${escapeTelegramHtml(cert.buyerName)})`,
          `📷 Послуга: ${escapeTelegramHtml(cert.serviceLabel)}`,
          cert.expiresAt
            ? `📅 Дійсний до: ${escapeTelegramHtml(formatZonedDateUk(cert.expiresAt, timeZone))}`
            : null,
          `<a href="${config.appUrl}/finances">Відкрити сертифікати у PhotoFlow →</a>`,
        ]
          .filter(Boolean)
          .join("\n");

        const sentCert = await sendTelegramMessage(msg, target);
        if (sentCert.ok) {
          totalRemindersSent += 1;
          await db.giftCertificate.update({
            where: { id: cert.id },
            data: { reminderSentAt: now },
          });
        }
      }

      // Client Birthday reminders
      if (settings.birthdayReminderEnabled) {
        const bdayTargetYmd = addDaysToYmd(
          todayYmd,
          settings.birthdayReminderDaysBefore ?? 1
        );
        const bdayClients = await db.client.findMany({
          where: {
            studioId: studio.id,
            birthDate: { not: null },
            OR: [
              { lastBirthdayNotifiedYear: null },
              { lastBirthdayNotifiedYear: { lt: bdayTargetYmd.year } },
            ],
          },
          select: {
            id: true,
            name: true,
            birthDate: true,
            language: true,
          },
        });

        for (const c of bdayClients) {
          if (!c.birthDate) continue;
          const bYmd = getZonedYmd(c.birthDate, timeZone);
          if (
            bYmd.month === bdayTargetYmd.month &&
            bYmd.day === bdayTargetYmd.day
          ) {
            const whenLabel =
              (settings.birthdayReminderDaysBefore ?? 1) === 0
                ? "сьогодні"
                : `через ${settings.birthdayReminderDaysBefore} дн.`;
            const msg = [
              `🎂 <b>День народження клієнта (${whenLabel})!</b>`,
              `👤 <b>${escapeTelegramHtml(c.name)}</b>`,
              c.language ? `🌐 Мова: ${escapeTelegramHtml(c.language)}` : null,
              `💡 Гарний привід надіслати привітання або подарунковий сертифікат.`,
              `<a href="${config.appUrl}/clients/${c.id}">Відкрити картку клієнта →</a>`,
            ]
              .filter(Boolean)
              .join("\n");

            const sentBday = await sendTelegramMessage(msg, target);
            if (sentBday.ok) {
              totalRemindersSent += 1;
              await db.client.update({
                where: { id: c.id },
                data: { lastBirthdayNotifiedYear: bdayTargetYmd.year },
              });
            }
          }
        }
      }
    }
  }

  return {
    ok: !primaryError || totalDigestSent || totalRemindersSent > 0,
    digestSent: totalDigestSent,
    remindersSent: totalRemindersSent,
    ...primaryStats,
    ...(primaryError ? { error: primaryError } : {}),
  };
}

export async function notifyAlbumStudentConfirmed(params: {
  studioId?: string;
  projectId: string;
  projectTitle: string;
  studentName: string;
  bookCaption: string;
  coverFilename?: string | null;
  individualPickedCount: number;
  commonLikedCount: number;
  parentName?: string | null;
  parentComment?: string | null;
}): Promise<void> {
  const { appUrl } = getTelegramConfig();
  const target = await resolveStudioTelegramTarget(params.studioId);
  if (!target) return;

  const lines = [
    `🎓 <b>Батьки підтвердили вибір для випускного альбому</b>`,
    `🏫 <b>Клас:</b> ${escapeTelegramHtml(params.projectTitle)}`,
    `🧒 <b>Учень:</b> ${escapeTelegramHtml(params.studentName)}`,
    `📖 <b>Підпис у книгу:</b> ${escapeTelegramHtml(params.bookCaption)}`,
    `🖼 <b>Обрано портретів:</b> ${params.individualPickedCount}${
      params.coverFilename
        ? ` (у віньєтку: <code>${escapeTelegramHtml(params.coverFilename)}</code>)`
        : ""
    }`,
    `❤️ <b>Лайків спільних фото:</b> ${params.commonLikedCount}`,
  ];
  if (params.parentName) {
    lines.push(`👤 <b>Батьки:</b> ${escapeTelegramHtml(params.parentName)}`);
  }
  if (params.parentComment) {
    lines.push(`💬 <b>Коментар:</b> ${escapeTelegramHtml(params.parentComment)}`);
  }
  lines.push(`<a href="${appUrl}/albums/${params.projectId}">Відкрити проєкт альбому →</a>`);

  await sendTelegramMessage(lines.join("\n"), target);
}
