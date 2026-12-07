"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  MAX_IMPORT_FILE_BYTES,
  parseClientsImportBuffer,
  type ImportRowError,
  type ParsedClientImportRow,
} from "@/lib/clients-excel";
import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import { clientInputSchema, type ActionResult } from "@/lib/validations";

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
  await requireAdminSession();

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

const commitSchema = z.object({
  duplicateMode: z.enum(["skip", "update"]),
  rows: z.array(clientInputSchema).min(1, "Немає валідних рядків для імпорту"),
});

export async function commitClientImportAction(
  rowsJson: string,
  duplicateMode: "skip" | "update"
): Promise<ActionResult<ClientImportSummary>> {
  await requireAdminSession();

  let rawRows: unknown;
  try {
    rawRows = JSON.parse(rowsJson);
  } catch {
    return { ok: false, error: "Некоректний формат даних імпорту" };
  }

  const parsed = commitSchema.safeParse({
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
          data: row,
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

    return { created, updated, skipped };
  });

  revalidatePath("/clients");
  revalidatePath("/leads");
  revalidatePath("/shoots");
  return { ok: true, data: summary };
}
