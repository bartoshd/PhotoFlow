"use server";

import { revalidatePath } from "next/cache";
import type { ClientType, Currency } from "@prisma/client";
import { z } from "zod";
import {
  autoMapHeaders,
  extractSpreadsheetMatrix,
  mapMatrixToClientImportResult,
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_ROWS,
  parseClientsImportBuffer,
  parseDelimitedTextMatrix,
  type ImportFieldKey,
  type ImportRowError,
  type ParsedClientImportRow,
} from "@/lib/clients-excel";
import { parseScatteredCrmText } from "@/lib/crm-text-parser";
import { db } from "@/lib/db";
import {
  pushAllClientsToGoogleSheets,
  pushClientToGoogleSheets,
} from "@/lib/google-sheets";
import { requireAdminSession } from "@/lib/server-auth";
import { parseVCardFileText } from "@/lib/vcard";
import {
  clientInputSchema,
  currencySchema,
  type ActionResult,
} from "@/lib/validations";

export interface SmartImportPreviewRow {
  tempId: string;
  selected: boolean;
  isMatch: boolean;
  type: ClientType;
  name: string;
  companyName: string | null;
  billingAddress: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  telegram: string | null;
  instagram: string | null;
  facebook: string | null;
  language: string | null;
  tags: string[];
  notes: string | null;
  shootTitle: string | null;
  shootDate: string | null;
  shootPrice: number | null;
  shootCurrency: Currency;
}

export interface ClientImportPreview {
  totalRows: number;
  validRows: ParsedClientImportRow[];
  errors: ImportRowError[];
  toCreateCount: number;
  existingMatchCount: number;
}

export interface ClientImportSummary {
  created: number;
  updated: number;
  skipped: number;
  shootsCreated: number;
}

export interface ExtractedTablePreview {
  headers: string[];
  sampleRows: string[][];
  matrix: string[][];
  defaultMapping: Record<number, ImportFieldKey | "ignore">;
}

function normalizePhone(phone: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d+]/g, "");
  return digits.length >= 6 ? digits : null;
}

function findMatchingClientId(
  row: {
    name: string;
    companyName: string | null;
    email: string | null;
    phone: string | null;
  },
  existing: {
    id: string;
    name: string;
    companyName: string | null;
    email: string | null;
    phone: string | null;
  }[]
): string | null {
  const emailLower = row.email?.trim().toLowerCase() || null;
  const phoneNorm = normalizePhone(row.phone);
  const nameLower = row.name.trim().toLowerCase();
  const companyLower = row.companyName?.trim().toLowerCase() || "";

  for (const c of existing) {
    if (emailLower && c.email && c.email.trim().toLowerCase() === emailLower) {
      return c.id;
    }
    const existingPhone = normalizePhone(c.phone);
    if (phoneNorm && existingPhone && existingPhone === phoneNorm) {
      return c.id;
    }
    if (
      c.name.trim().toLowerCase() === nameLower &&
      (c.companyName?.trim().toLowerCase() || "") === companyLower
    ) {
      return c.id;
    }
  }
  return null;
}

export async function previewClientImportAction(
  formData: FormData
): Promise<ActionResult<ClientImportPreview>> {
  const session = await requireAdminSession();

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Оберіть файл .xlsx або .csv" };
  }

  if (file.size > MAX_IMPORT_FILE_BYTES) {
    return { ok: false, error: "Файл завеликий (максимум 5 МБ)" };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const parsed = await parseClientsImportBuffer(buffer, file.name);

  if (parsed.totalRows === 0 && parsed.errors.length > 0) {
    return { ok: false, error: parsed.errors[0].error };
  }

  const existing = await db.client.findMany({
    where: { studioId: session.studioId },
    select: {
      id: true,
      name: true,
      companyName: true,
      email: true,
      phone: true,
    },
  });

  let existingMatchCount = 0;
  let toCreateCount = 0;
  for (const row of parsed.validRows) {
    if (findMatchingClientId(row, existing)) {
      existingMatchCount++;
    } else {
      toCreateCount++;
    }
  }

  return {
    ok: true,
    data: {
      totalRows: parsed.totalRows,
      validRows: parsed.validRows,
      errors: parsed.errors,
      toCreateCount,
      existingMatchCount,
    },
  };
}

export async function extractTableForMappingAction(
  formData: FormData
): Promise<ActionResult<ExtractedTablePreview>> {
  await requireAdminSession();

  const pasted = formData.get("pastedText")?.toString()?.trim();
  const file = formData.get("file");
  let matrix: string[][] = [];

  if (pasted) {
    matrix = parseDelimitedTextMatrix(pasted);
  } else if (file instanceof File && file.size > 0) {
    if (file.size > MAX_IMPORT_FILE_BYTES) {
      return { ok: false, error: "Файл завеликий (максимум 5 МБ)" };
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const extracted = await extractSpreadsheetMatrix(buffer, file.name);
    if (extracted.error) {
      return { ok: false, error: extracted.error };
    }
    matrix = extracted.matrix;
  } else {
    return { ok: false, error: "Оберіть файл (.xlsx/.csv) або вставте таблицю з Google Sheets" };
  }

  if (matrix.length < 2) {
    return {
      ok: false,
      error: "Потрібен рядок заголовків і хоча б один рядок із даними",
    };
  }
  if (matrix.length - 1 > MAX_IMPORT_ROWS) {
    return {
      ok: false,
      error: `Перевищено ліміт рядків (${matrix.length - 1} > ${MAX_IMPORT_ROWS})`,
    };
  }

  const headers = matrix[0];
  return {
    ok: true,
    data: {
      headers,
      sampleRows: matrix.slice(1, 4),
      matrix,
      defaultMapping: autoMapHeaders(headers),
    },
  };
}

export async function previewMappedTableImportAction(input: {
  matrixJson: string;
  mappingJson: string;
}): Promise<ActionResult<{ rows: SmartImportPreviewRow[]; errors: ImportRowError[] }>> {
  const session = await requireAdminSession();

  let matrix: string[][];
  let mapping: Record<number, ImportFieldKey | "ignore">;
  try {
    matrix = JSON.parse(input.matrixJson) as string[][];
    mapping = JSON.parse(input.mappingJson) as Record<number, ImportFieldKey | "ignore">;
  } catch {
    return { ok: false, error: "Некоректні дані мапінгу" };
  }

  const parsed = mapMatrixToClientImportResult(matrix, mapping);
  if (parsed.totalRows === 0 && parsed.errors.length > 0) {
    return { ok: false, error: parsed.errors[0].error };
  }

  const existing = await db.client.findMany({
    where: { studioId: session.studioId },
    select: { id: true, name: true, companyName: true, email: true, phone: true },
  });

  const rows: SmartImportPreviewRow[] = parsed.validRows.map((row, idx) => ({
    tempId: `tbl-${idx}`,
    selected: true,
    isMatch: Boolean(findMatchingClientId(row, existing)),
    type: row.type,
    name: row.name,
    companyName: row.companyName,
    billingAddress: row.billingAddress,
    email: row.email,
    phone: row.phone,
    whatsapp: row.whatsapp,
    telegram: row.telegram,
    instagram: row.instagram,
    facebook: row.facebook,
    language: row.language,
    tags: row.tags,
    notes: row.notes,
    shootTitle: row.shootTitle,
    shootDate: row.shootDate,
    shootPrice: row.shootPrice,
    shootCurrency: row.shootCurrency,
  }));

  return { ok: true, data: { rows, errors: parsed.errors } };
}

export async function previewVCardImportAction(
  formData: FormData
): Promise<ActionResult<{ rows: SmartImportPreviewRow[] }>> {
  const session = await requireAdminSession();

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Оберіть файл .vcf із контактами" };
  }
  if (file.size > MAX_IMPORT_FILE_BYTES) {
    return { ok: false, error: "Файл .vcf завеликий (максимум 5 МБ)" };
  }

  const text = await file.text();
  const contacts = parseVCardFileText(text, MAX_IMPORT_ROWS);
  if (contacts.length === 0) {
    return { ok: false, error: "Не знайдено контактів у файлі .vcf" };
  }

  const existing = await db.client.findMany({
    where: { studioId: session.studioId },
    select: { id: true, name: true, companyName: true, email: true, phone: true },
  });

  const rows: SmartImportPreviewRow[] = contacts.map((c) => {
    const isMatch = Boolean(
      findMatchingClientId(
        { name: c.name, companyName: c.companyName, email: c.email, phone: c.phone },
        existing
      )
    );
    return {
      tempId: c.uid,
      selected: !isMatch, // Pre-select new contacts; user can toggle any contact!
      isMatch,
      type: c.companyName ? "COMPANY" : "INDIVIDUAL",
      name: c.name,
      companyName: c.companyName,
      billingAddress: null,
      email: c.email,
      phone: c.phone,
      whatsapp: c.phone,
      telegram: c.telegram,
      instagram: c.instagram,
      facebook: null,
      language: null,
      tags: ["Контакти телефону"],
      notes: c.notes,
      shootTitle: null,
      shootDate: null,
      shootPrice: null,
      shootCurrency: "EUR",
    };
  });

  return { ok: true, data: { rows } };
}

export async function previewScatteredTextImportAction(
  rawText: string
): Promise<ActionResult<{ rows: SmartImportPreviewRow[] }>> {
  const session = await requireAdminSession();

  if (!rawText.trim()) {
    return { ok: false, error: "Вставте текст із переписки чи нотаток" };
  }

  const entries = await parseScatteredCrmText(rawText);
  if (entries.length === 0) {
    return { ok: false, error: "Не вдалося розпізнати контакти в тексті" };
  }

  const existing = await db.client.findMany({
    where: { studioId: session.studioId },
    select: { id: true, name: true, companyName: true, email: true, phone: true },
  });

  const rows: SmartImportPreviewRow[] = entries.map((e, idx) => ({
    tempId: `txt-${idx}`,
    selected: true,
    isMatch: Boolean(
      findMatchingClientId(
        { name: e.name, companyName: null, email: e.email, phone: e.phone },
        existing
      )
    ),
    type: "INDIVIDUAL",
    name: e.name,
    companyName: null,
    billingAddress: null,
    email: e.email,
    phone: e.phone,
    whatsapp: e.whatsapp,
    telegram: e.telegram,
    instagram: e.instagram,
    facebook: e.facebook,
    language: e.language,
    tags: e.tags,
    notes: e.notes,
    shootTitle: e.shootTitle,
    shootDate: e.shootDate,
    shootPrice: e.shootPrice,
    shootCurrency: e.shootCurrency,
  }));

  return { ok: true, data: { rows } };
}

const smartRowSchema = clientInputSchema.extend({
  shootTitle: z.string().trim().nullable().optional(),
  shootDate: z.string().trim().nullable().optional(),
  shootPrice: z.number().min(0).nullable().optional(),
  shootCurrency: currencySchema.default("EUR"),
});

const smartCommitSchema = z.object({
  duplicateMode: z.enum(["skip", "update"]),
  createShoots: z.boolean().default(true),
  rows: z.array(smartRowSchema).min(1, "Оберіть хоча б один запис для імпорту"),
});

export async function commitSmartClientImportAction(input: {
  rowsJson: string;
  duplicateMode: "skip" | "update";
  createShoots: boolean;
}): Promise<ActionResult<ClientImportSummary>> {
  const session = await requireAdminSession();

  let rawRows: unknown;
  try {
    rawRows = JSON.parse(input.rowsJson);
  } catch {
    return { ok: false, error: "Некоректний формат даних імпорту" };
  }

  const parsed = smartCommitSchema.safeParse({
    duplicateMode: input.duplicateMode,
    createShoots: input.createShoots,
    rows: rawRows,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації імпорту",
    };
  }

  const touchedIds: string[] = [];

  const summary = await db.$transaction(async (tx) => {
    const existing = await tx.client.findMany({
      where: { studioId: session.studioId },
      select: {
        id: true,
        name: true,
        companyName: true,
        email: true,
        phone: true,
      },
    });

    let created = 0;
    let updated = 0;
    let skipped = 0;
    let shootsCreated = 0;
    const now = new Date();

    for (const row of parsed.data.rows) {
      const { shootTitle, shootDate, shootPrice, shootCurrency, ...clientFields } = row;
      let targetClientId = findMatchingClientId(clientFields, existing);

      if (targetClientId) {
        if (parsed.data.duplicateMode === "skip") {
          skipped++;
        } else {
          await tx.client.update({
            where: { id: targetClientId },
            data: {
              ...clientFields,
              syncUpdatedAt: now,
            },
          });
          updated++;
          touchedIds.push(targetClientId);
        }
      } else {
        const inserted = await tx.client.create({
          data: {
            studioId: session.studioId,
            ...clientFields,
            syncUpdatedAt: now,
            activities: {
              create: {
                type: "IMPORT",
                content: "Імпортовано в базу PhotoFlow",
              },
            },
          },
          select: {
            id: true,
            name: true,
            companyName: true,
            email: true,
            phone: true,
          },
        });
        existing.push(inserted);
        targetClientId = inserted.id;
        created++;
        touchedIds.push(targetClientId);
      }

      if (
        parsed.data.createShoots &&
        targetClientId &&
        (shootTitle || shootDate || (shootPrice !== null && shootPrice !== undefined))
      ) {
        const parsedDate = shootDate ? new Date(`${shootDate}T10:00:00`) : new Date();
        const validStart = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
        const isPast = validStart < now;

        await tx.shoot.create({
          data: {
            studioId: session.studioId,
            title: shootTitle || `Зйомка — ${clientFields.name}`,
            clientId: targetClientId,
            status: isPast ? "DELIVERED" : "PLANNED",
            startTime: validStart,
            endTime: new Date(validStart.getTime() + 2 * 3600_000),
            price: shootPrice ?? 0,
            deposit: 0,
            isDepositPaid: isPast,
            isFullyPaid: isPast,
            currency: shootCurrency,
          },
        });
        shootsCreated++;
      }
    }

    return { created, updated, skipped, shootsCreated };
  });

  if (touchedIds.length > 0 && touchedIds.length <= 5) {
    for (const id of touchedIds) {
      await pushClientToGoogleSheets(id);
    }
  } else if (touchedIds.length > 5) {
    await pushAllClientsToGoogleSheets(session.studioId);
  }

  revalidatePath("/clients");
  revalidatePath("/leads");
  revalidatePath("/shoots");
  revalidatePath("/");
  return { ok: true, data: summary };
}

const legacyCommitSchema = z.object({
  duplicateMode: z.enum(["skip", "update"]),
  rows: z.array(clientInputSchema).min(1, "Немає валідних рядків для імпорту"),
});

export async function commitClientImportAction(
  rowsJson: string,
  duplicateMode: "skip" | "update"
): Promise<ActionResult<ClientImportSummary>> {
  const session = await requireAdminSession();

  let rawRows: unknown;
  try {
    rawRows = JSON.parse(rowsJson);
  } catch {
    return { ok: false, error: "Некоректний формат даних імпорту" };
  }

  const parsed = legacyCommitSchema.safeParse({
    duplicateMode,
    rows: rawRows,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації імпорту",
    };
  }

  const summary = await db.$transaction(async (tx) => {
    const existing = await tx.client.findMany({
      where: { studioId: session.studioId },
      select: {
        id: true,
        name: true,
        companyName: true,
        email: true,
        phone: true,
      },
    });

    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (const row of parsed.data.rows) {
      const matchedId = findMatchingClientId(row, existing);
      if (matchedId) {
        if (parsed.data.duplicateMode === "skip") {
          skipped++;
          continue;
        }
        await tx.client.update({
          where: { id: matchedId },
          data: row,
        });
        updated++;
      } else {
        const inserted = await tx.client.create({
          data: { studioId: session.studioId, ...row },
          select: {
            id: true,
            name: true,
            companyName: true,
            email: true,
            phone: true,
          },
        });
        existing.push(inserted);
        created++;
      }
    }

    return { created, updated, skipped, shootsCreated: 0 };
  });

  revalidatePath("/clients");
  revalidatePath("/leads");
  revalidatePath("/shoots");
  return { ok: true, data: summary };
}
