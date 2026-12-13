import crypto from "crypto";
import type { ClientType, Currency } from "@prisma/client";
import { db } from "@/lib/db";
import { constantTimeEqual } from "@/lib/telegram";
import { formatMoney } from "@/lib/utils";

export interface GoogleSheetClientRow {
  photoflowId: string;
  name: string;
  type: "B2C" | "B2B";
  companyName: string;
  phone: string;
  whatsapp: string;
  email: string;
  telegram: string;
  instagram: string;
  facebook: string;
  language: string;
  tags: string;
  shootsCount: number;
  ltv: string;
  notes: string;
  updatedAt: string;
}

export interface IncomingGoogleSheetRow {
  photoflowId?: string;
  name?: string;
  type?: string;
  companyName?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  telegram?: string;
  instagram?: string;
  facebook?: string;
  language?: string;
  tags?: string;
  notes?: string;
  updatedAt?: string;
}

export async function getOrCreateGoogleSheetsSettings(studioId = "default") {
  const existing = await db.studioSettings.upsert({
    where: { studioId },
    create: {
      studioId,
      googleSheetsSyncSecret: crypto.randomBytes(24).toString("hex"),
    },
    update: {},
    select: {
      studioId: true,
      googleSheetsEnabled: true,
      googleSheetsWebAppUrl: true,
      googleSheetsSyncSecret: true,
      googleSheetsLastSyncAt: true,
    },
  });

  if (!existing.googleSheetsSyncSecret) {
    const generated = crypto.randomBytes(24).toString("hex");
    return db.studioSettings.update({
      where: { studioId },
      data: { googleSheetsSyncSecret: generated },
      select: {
        studioId: true,
        googleSheetsEnabled: true,
        googleSheetsWebAppUrl: true,
        googleSheetsSyncSecret: true,
        googleSheetsLastSyncAt: true,
      },
    });
  }

  return existing;
}

export async function verifyGoogleSheetsSecret(
  headerSecret: string | null
): Promise<{ ok: boolean; studioId?: string }> {
  if (!headerSecret) return { ok: false };
  const secret = headerSecret.trim();
  const candidates = await db.studioSettings.findMany({
    where: { googleSheetsSyncSecret: { not: null } },
    select: { studioId: true, googleSheetsSyncSecret: true },
  });
  for (const row of candidates) {
    if (row.googleSheetsSyncSecret && constantTimeEqual(secret, row.googleSheetsSyncSecret)) {
      return { ok: true, studioId: row.studioId };
    }
  }
  return { ok: false };
}

export async function formatClientForGoogleSheet(clientId: string): Promise<GoogleSheetClientRow | null> {
  const client = await db.client.findUnique({
    where: { id: clientId },
    include: {
      shoots: {
        where: { status: { not: "CANCELLED" } },
        select: { price: true, currency: true },
      },
    },
  });
  if (!client) return null;

  const totals = new Map<Currency, number>();
  for (const s of client.shoots) {
    totals.set(s.currency, (totals.get(s.currency) ?? 0) + Number(s.price));
  }
  const ltvParts = Array.from(totals.entries())
    .filter(([, amt]) => amt > 0)
    .map(([cur, amt]) => formatMoney(amt, cur));

  return {
    photoflowId: client.id,
    name: client.name,
    type: client.type === "COMPANY" ? "B2B" : "B2C",
    companyName: client.companyName ?? "",
    phone: client.phone ?? "",
    whatsapp: client.whatsapp ?? "",
    email: client.email ?? "",
    telegram: client.telegram ?? "",
    instagram: client.instagram ?? "",
    facebook: client.facebook ?? "",
    language: client.language ?? "",
    tags: client.tags.join(", "),
    shootsCount: client.shoots.length,
    ltv: ltvParts.length > 0 ? ltvParts.join(" + ") : "0 €",
    notes: client.notes ?? "",
    updatedAt: client.updatedAt.toISOString(),
  };
}

export async function listAllClientsForGoogleSheet(
  studioId = "default"
): Promise<GoogleSheetClientRow[]> {
  const clients = await db.client.findMany({
    where: { studioId },
    orderBy: { createdAt: "asc" },
    include: {
      shoots: {
        where: { status: { not: "CANCELLED" } },
        select: { price: true, currency: true },
      },
    },
  });

  return clients.map((client) => {
    const totals = new Map<Currency, number>();
    for (const s of client.shoots) {
      totals.set(s.currency, (totals.get(s.currency) ?? 0) + Number(s.price));
    }
    const ltvParts = Array.from(totals.entries())
      .filter(([, amt]) => amt > 0)
      .map(([cur, amt]) => formatMoney(amt, cur));

    return {
      photoflowId: client.id,
      name: client.name,
      type: client.type === "COMPANY" ? "B2B" : "B2C",
      companyName: client.companyName ?? "",
      phone: client.phone ?? "",
      whatsapp: client.whatsapp ?? "",
      email: client.email ?? "",
      telegram: client.telegram ?? "",
      instagram: client.instagram ?? "",
      facebook: client.facebook ?? "",
      language: client.language ?? "",
      tags: client.tags.join(", "),
      shootsCount: client.shoots.length,
      ltv: ltvParts.length > 0 ? ltvParts.join(" + ") : "0 €",
      notes: client.notes ?? "",
      updatedAt: client.updatedAt.toISOString(),
    };
  });
}

function parseTypeFromSheet(raw?: string): ClientType {
  const v = (raw || "").trim().toLowerCase();
  return v === "b2b" || v === "company" || v.includes("компан") ? "COMPANY" : "INDIVIDUAL";
}

function parseTagsFromSheet(raw?: string): string[] {
  return (raw || "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

export async function upsertClientFromGoogleSheetRow(
  row: IncomingGoogleSheetRow,
  studioId = "default"
): Promise<GoogleSheetClientRow | null> {
  const name = (row.name || "").trim();
  if (!name) return null;

  const cleanOrNull = (val?: string) => {
    const t = (val || "").trim();
    return t.length > 0 ? t : null;
  };

  const payload = {
    name,
    type: parseTypeFromSheet(row.type),
    companyName: cleanOrNull(row.companyName),
    phone: cleanOrNull(row.phone),
    whatsapp: cleanOrNull(row.whatsapp) ?? cleanOrNull(row.phone),
    email: cleanOrNull(row.email),
    telegram: cleanOrNull(row.telegram),
    instagram: cleanOrNull(row.instagram),
    facebook: cleanOrNull(row.facebook),
    language: cleanOrNull(row.language),
    tags: parseTagsFromSheet(row.tags),
    notes: cleanOrNull(row.notes),
    syncUpdatedAt: new Date(),
  };

  let targetId = cleanOrNull(row.photoflowId);
  if (targetId) {
    const byId = await db.client.findFirst({
      where: { id: targetId, studioId },
      select: { id: true },
    });
    if (!byId) targetId = null;
  }

  if (!targetId && payload.email) {
    const byEmail = await db.client.findFirst({
      where: { studioId, email: { equals: payload.email, mode: "insensitive" } },
      select: { id: true },
    });
    if (byEmail) targetId = byEmail.id;
  }

  if (!targetId && payload.phone) {
    const byPhone = await db.client.findFirst({
      where: { studioId, phone: payload.phone },
      select: { id: true },
    });
    if (byPhone) targetId = byPhone.id;
  }

  if (targetId) {
    const existing = await db.client.findFirst({
      where: { id: targetId, studioId },
      select: { updatedAt: true },
    });
    const sheetUpdated = row.updatedAt ? new Date(row.updatedAt) : null;
    if (
      existing &&
      sheetUpdated &&
      !Number.isNaN(sheetUpdated.getTime()) &&
      existing.updatedAt.getTime() > sheetUpdated.getTime() + 5000
    ) {
      // CRM record is newer; return authoritative CRM row so Sheet catches up
      return formatClientForGoogleSheet(targetId);
    }

    await db.client.update({
      where: { id: targetId },
      data: payload,
    });
    return formatClientForGoogleSheet(targetId);
  }

  const created = await db.client.create({
    data: {
      studioId,
      ...payload,
      activities: {
        create: {
          type: "IMPORT",
          content: "Клієнта синхронізовано з Google Таблиці",
        },
      },
    },
    select: { id: true },
  });

  return formatClientForGoogleSheet(created.id);
}

export async function pushClientToGoogleSheets(clientId: string): Promise<void> {
  try {
    const client = await db.client.findUnique({
      where: { id: clientId },
      select: { studioId: true },
    });
    if (!client) return;

    const settings = await db.studioSettings.findUnique({
      where: { studioId: client.studioId },
      select: {
        googleSheetsEnabled: true,
        googleSheetsWebAppUrl: true,
        googleSheetsSyncSecret: true,
      },
    });
    if (
      !settings?.googleSheetsEnabled ||
      !settings.googleSheetsWebAppUrl ||
      !settings.googleSheetsSyncSecret
    ) {
      return;
    }

    const formatted = await formatClientForGoogleSheet(clientId);
    if (!formatted) return;

    await fetch(settings.googleSheetsWebAppUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret: settings.googleSheetsSyncSecret,
        action: "upsert_row",
        row: formatted,
      }),
      signal: AbortSignal.timeout(6000),
    });
  } catch (error) {
    console.error("Push to Google Sheets failed:", error);
  }
}

export async function pushAllClientsToGoogleSheets(
  studioId = "default"
): Promise<{
  ok: boolean;
  count?: number;
  error?: string;
}> {
  const settings = await db.studioSettings.findUnique({
    where: { studioId },
    select: {
      googleSheetsEnabled: true,
      googleSheetsWebAppUrl: true,
      googleSheetsSyncSecret: true,
    },
  });

  if (!settings?.googleSheetsWebAppUrl || !settings.googleSheetsSyncSecret) {
    return {
      ok: false,
      error: "Вкажіть Web App URL вашого Google Apps Script і увімкніть інтеграцію.",
    };
  }

  const rows = await listAllClientsForGoogleSheet(studioId);
  try {
    const res = await fetch(settings.googleSheetsWebAppUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret: settings.googleSheetsSyncSecret,
        action: "replace_all",
        rows,
      }),
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) {
      return { ok: false, error: `Google Apps Script повернув HTTP ${res.status}` };
    }

    const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (data && data.ok === false) {
      return { ok: false, error: data.error || "Помилка Google Apps Script" };
    }

    await db.studioSettings.update({
      where: { studioId },
      data: { googleSheetsLastSyncAt: new Date() },
    });

    return { ok: true, count: rows.length };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Не вдалося підключитися до Google Apps Script",
    };
  }
}

export { buildGoogleAppsScriptTemplate } from "@/lib/google-sheets-template";
