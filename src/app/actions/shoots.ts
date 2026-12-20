"use server";

import { revalidatePath } from "next/cache";
import type { ShootStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { pushClientToGoogleSheets } from "@/lib/google-sheets";
import { requireAdminSession } from "@/lib/server-auth";
import { computeUpdatedDeadline } from "@/lib/shoot-lifecycle";
import { getStudioTimezone, reparseFormDate } from "@/lib/studio-timezone";
import {
  expenseInputSchema,
  savedLocationInputSchema,
  shootInputSchema,
  shootScheduleLocationSchema,
  shootStatusSchema,
  type ActionResult,
} from "@/lib/validations";

function extractShootData(formData: FormData, timeZone: string) {
  return {
    title: formData.get("title")?.toString() ?? "",
    shootType: formData.get("shootType")?.toString(),
    status: formData.get("status")?.toString() || "PLANNED",
    clientId: formData.get("clientId")?.toString() ?? "",
    startTime: reparseFormDate(formData.get("startTime"), timeZone) ?? "",
    endTime: reparseFormDate(formData.get("endTime"), timeZone),
    deliveryDeadline: reparseFormDate(formData.get("deliveryDeadline"), timeZone),
    deadlineDaysOffset: formData.get("deadlineDaysOffset")?.toString(),
    locationName: formData.get("locationName")?.toString(),
    locationAddress: formData.get("locationAddress")?.toString(),
    locationMapsUrl: formData.get("locationMapsUrl")?.toString(),
    clientNotes: formData.get("clientNotes")?.toString(),
    crewNotes: formData.get("crewNotes")?.toString(),
    price: formData.get("price")?.toString() ?? "0",
    deposit: formData.get("deposit")?.toString() ?? "0",
    isDepositPaid: formData.get("isDepositPaid") === "on" || formData.get("isDepositPaid") === "true",
    isFullyPaid: formData.get("isFullyPaid") === "on" || formData.get("isFullyPaid") === "true",
    isTfp: formData.get("isTfp") === "on" || formData.get("isTfp") === "true",
    currency: formData.get("currency")?.toString() || "EUR",
  };
}

export async function createShootAction(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdminSession();
  const tz = await getStudioTimezone(session.studioId);

  const parsed = shootInputSchema.safeParse(extractShootData(formData, tz));
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }
  if (parsed.data.endTime && parsed.data.endTime < parsed.data.startTime) {
    return {
      ok: false,
      error: "Час завершення не може бути раніше початку зйомки",
    };
  }

  const clientExists = await db.client.findFirst({
    where: { id: parsed.data.clientId, studioId: session.studioId },
    select: { id: true },
  });
  if (!clientExists) {
    return { ok: false, error: "Клієнта не знайдено" };
  }

  const deadlineResolved = computeUpdatedDeadline({
    newStartTime: parsed.data.startTime,
    submittedDeadline: parsed.data.deliveryDeadline ?? null,
    submittedOffset: parsed.data.deadlineDaysOffset ?? null,
    clearOffset: formData.get("clearDeadlineOffset") === "1",
  });

  const created = await db.shoot.create({
    data: {
      studioId: session.studioId,
      ...parsed.data,
      deliveryDeadline: deadlineResolved.deliveryDeadline,
      deadlineDaysOffset: deadlineResolved.deadlineDaysOffset,
    },
    select: { id: true },
  });

  await pushClientToGoogleSheets(parsed.data.clientId);

  revalidatePath("/shoots");
  revalidatePath("/clients");
  revalidatePath("/");
  return { ok: true, data: created };
}

export async function updateShootAction(
  id: string,
  formData: FormData
): Promise<ActionResult> {
  const session = await requireAdminSession();
  const tz = await getStudioTimezone(session.studioId);

  const parsed = shootInputSchema.safeParse(extractShootData(formData, tz));
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }
  if (parsed.data.endTime && parsed.data.endTime < parsed.data.startTime) {
    return {
      ok: false,
      error: "Час завершення не може бути раніше початку зйомки",
    };
  }

  const existing = await db.shoot.findFirst({
    where: { id, studioId: session.studioId },
    select: {
      startTime: true,
      deliveryDeadline: true,
      deadlineDaysOffset: true,
    },
  });
  if (!existing) {
    return { ok: false, error: "Зйомку не знайдено" };
  }
  const startTimeChanged =
    existing.startTime.getTime() !== parsed.data.startTime.getTime();
  const deadlineResolved = computeUpdatedDeadline({
    newStartTime: parsed.data.startTime,
    oldStartTime: existing.startTime,
    submittedDeadline: parsed.data.deliveryDeadline ?? null,
    oldDeadline: existing.deliveryDeadline,
    submittedOffset: parsed.data.deadlineDaysOffset ?? null,
    oldOffset: existing.deadlineDaysOffset,
    clearOffset: formData.get("clearDeadlineOffset") === "1",
  });

  await db.shoot.update({
    where: { id },
    data: {
      ...parsed.data,
      deliveryDeadline: deadlineResolved.deliveryDeadline,
      deadlineDaysOffset: deadlineResolved.deadlineDaysOffset,
      ...(startTimeChanged ? { reminderSentAt: null } : {}),
    },
  });

  await pushClientToGoogleSheets(parsed.data.clientId);

  revalidatePath("/shoots");
  revalidatePath(`/shoots/${id}`);
  revalidatePath("/clients");
  revalidatePath("/");
  return { ok: true };
}

export async function updateShootScheduleLocationAction(
  id: string,
  formData: FormData
): Promise<ActionResult> {
  const session = await requireAdminSession();
  const tz = await getStudioTimezone(session.studioId);

  const parsed = shootScheduleLocationSchema.safeParse({
    startTime: reparseFormDate(formData.get("startTime"), tz) ?? "",
    endTime: reparseFormDate(formData.get("endTime"), tz),
    deliveryDeadline: reparseFormDate(formData.get("deliveryDeadline"), tz),
    deadlineDaysOffset: formData.get("deadlineDaysOffset")?.toString(),
    locationName: formData.get("locationName")?.toString(),
    locationAddress: formData.get("locationAddress")?.toString(),
    locationMapsUrl: formData.get("locationMapsUrl")?.toString(),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }
  if (parsed.data.endTime && parsed.data.endTime < parsed.data.startTime) {
    return {
      ok: false,
      error: "Час завершення не може бути раніше початку зйомки",
    };
  }

  const existing = await db.shoot.findFirst({
    where: { id, studioId: session.studioId },
    select: {
      startTime: true,
      deliveryDeadline: true,
      deadlineDaysOffset: true,
      clientId: true,
      clientToken: true,
    },
  });
  if (!existing) {
    return { ok: false, error: "Зйомку не знайдено" };
  }

  const startTimeChanged =
    existing.startTime.getTime() !== parsed.data.startTime.getTime();
  const deadlineResolved = computeUpdatedDeadline({
    newStartTime: parsed.data.startTime,
    oldStartTime: existing.startTime,
    submittedDeadline: parsed.data.deliveryDeadline ?? null,
    oldDeadline: existing.deliveryDeadline,
    submittedOffset: parsed.data.deadlineDaysOffset ?? null,
    oldOffset: existing.deadlineDaysOffset,
    clearOffset: formData.get("clearDeadlineOffset") === "1",
  });

  await db.shoot.update({
    where: { id },
    data: {
      ...parsed.data,
      deliveryDeadline: deadlineResolved.deliveryDeadline,
      deadlineDaysOffset: deadlineResolved.deadlineDaysOffset,
      ...(startTimeChanged ? { reminderSentAt: null } : {}),
    },
  });

  await pushClientToGoogleSheets(existing.clientId);

  revalidatePath("/shoots");
  revalidatePath(`/shoots/${id}`);
  revalidatePath(`/s/client/${existing.clientToken}`);
  revalidatePath("/");
  return { ok: true };
}

export async function updateShootStatusAction(
  id: string,
  status: ShootStatus
): Promise<ActionResult> {
  const session = await requireAdminSession();

  const parsed = shootStatusSchema.safeParse(status);
  if (!parsed.success) {
    return { ok: false, error: "Некоректний статус зйомки" };
  }

  const updated = await db.shoot.updateMany({
    where: { id, studioId: session.studioId },
    data: { status: parsed.data },
  });
  if (updated.count === 0) {
    return { ok: false, error: "Зйомку не знайдено" };
  }

  revalidatePath("/shoots");
  revalidatePath(`/shoots/${id}`);
  revalidatePath("/");
  return { ok: true };
}

export async function deleteShootAction(id: string): Promise<ActionResult> {
  const session = await requireAdminSession();

  await db.shoot.deleteMany({ where: { id, studioId: session.studioId } });

  revalidatePath("/shoots");
  revalidatePath("/clients");
  revalidatePath("/leads");
  revalidatePath("/");
  return { ok: true };
}

export async function createExpenseAction(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdminSession();

  const parsed = expenseInputSchema.safeParse({
    shootId: formData.get("shootId")?.toString(),
    title: formData.get("title")?.toString() ?? "",
    amount: formData.get("amount")?.toString() ?? "",
    currency: formData.get("currency")?.toString() || "EUR",
    isPaid: formData.get("isPaid") === "on" || formData.get("isPaid") === "true",
    payerType:
      formData.get("payerType")?.toString() === "CLIENT_COMPENSATED"
        ? "CLIENT_COMPENSATED"
        : "STUDIO",
    date: formData.get("date")?.toString(),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  if (parsed.data.shootId) {
    const ownedShoot = await db.shoot.findFirst({
      where: { id: parsed.data.shootId, studioId: session.studioId },
      select: { id: true },
    });
    if (!ownedShoot) return { ok: false, error: "Зйомку не знайдено" };
  }

  const created = await db.expense.create({
    data: { studioId: session.studioId, ...parsed.data },
    select: { id: true },
  });

  if (parsed.data.shootId) {
    revalidatePath(`/shoots/${parsed.data.shootId}`);
  }
  revalidatePath("/shoots");
  revalidatePath("/");
  return { ok: true, data: created };
}

export async function toggleExpensePaidAction(
  expenseId: string,
  isPaid: boolean,
  shootId?: string | null
): Promise<ActionResult> {
  const session = await requireAdminSession();

  await db.expense.updateMany({
    where: { id: expenseId, studioId: session.studioId },
    data: { isPaid },
  });

  if (shootId) {
    revalidatePath(`/shoots/${shootId}`);
  }
  revalidatePath("/shoots");
  revalidatePath("/");
  return { ok: true };
}

export async function deleteExpenseAction(
  expenseId: string,
  shootId?: string | null
): Promise<ActionResult> {
  const session = await requireAdminSession();

  await db.expense.deleteMany({
    where: { id: expenseId, studioId: session.studioId },
  });

  if (shootId) {
    revalidatePath(`/shoots/${shootId}`);
  }
  revalidatePath("/shoots");
  revalidatePath("/finances");
  revalidatePath("/");
  return { ok: true };
}

export async function updateShootPaymentStatusAction(
  shootId: string,
  payload: { isDepositPaid?: boolean; isFullyPaid?: boolean }
): Promise<ActionResult> {
  const session = await requireAdminSession();

  const data: { isDepositPaid?: boolean; isFullyPaid?: boolean } = {};
  if (typeof payload.isDepositPaid === "boolean") {
    data.isDepositPaid = payload.isDepositPaid;
  }
  if (typeof payload.isFullyPaid === "boolean") {
    data.isFullyPaid = payload.isFullyPaid;
    if (payload.isFullyPaid) {
      data.isDepositPaid = true;
    }
  }

  const shoot = await db.shoot.findFirst({
    where: { id: shootId, studioId: session.studioId },
    select: { clientId: true },
  });
  if (!shoot) {
    return { ok: false, error: "Зйомку не знайдено" };
  }

  await db.shoot.updateMany({
    where: { id: shootId, studioId: session.studioId },
    data,
  });

  revalidatePath("/finances");
  revalidatePath("/shoots");
  revalidatePath(`/shoots/${shootId}`);
  revalidatePath("/clients");
  revalidatePath(`/clients/${shoot.clientId}`);
  revalidatePath("/");
  return { ok: true };
}

export interface SavedLocationDto {
  id: string;
  name: string;
  address: string | null;
  mapsUrl: string | null;
  notes: string | null;
}

export async function createSavedLocationAction(input: {
  name: string;
  address?: string;
  mapsUrl?: string;
  notes?: string;
}): Promise<ActionResult<SavedLocationDto>> {
  const session = await requireAdminSession();
  const parsed = savedLocationInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Вкажіть коректну локацію",
    };
  }

  const existing = await db.savedLocation.findFirst({
    where: {
      studioId: session.studioId,
      name: { equals: parsed.data.name, mode: "insensitive" },
    },
  });

  const saved = existing
    ? await db.savedLocation.update({
        where: { id: existing.id },
        data: {
          address: parsed.data.address ?? existing.address,
          mapsUrl: parsed.data.mapsUrl ?? existing.mapsUrl,
          notes: parsed.data.notes ?? existing.notes,
        },
      })
    : await db.savedLocation.create({
        data: {
          studioId: session.studioId,
          name: parsed.data.name,
          address: parsed.data.address ?? null,
          mapsUrl: parsed.data.mapsUrl ?? null,
          notes: parsed.data.notes ?? null,
        },
      });

  revalidatePath("/shoots");
  return {
    ok: true,
    data: {
      id: saved.id,
      name: saved.name,
      address: saved.address,
      mapsUrl: saved.mapsUrl,
      notes: saved.notes,
    },
  };
}

export async function deleteSavedLocationAction(
  id: string
): Promise<ActionResult> {
  const session = await requireAdminSession();
  await db.savedLocation.deleteMany({
    where: { id, studioId: session.studioId },
  });
  revalidatePath("/shoots");
  return { ok: true };
}

export async function toggleBlockedDateAction(
  ymd: string,
  note?: string
): Promise<ActionResult<{ blocked: boolean }>> {
  const session = await requireAdminSession();
  const clean = ymd.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return { ok: false, error: "Некоректна дата" };
  }

  const existing = await db.studioBlockedDate.findUnique({
    where: {
      studioId_ymd: {
        studioId: session.studioId,
        ymd: clean,
      },
    },
  });

  if (existing) {
    await db.studioBlockedDate.delete({ where: { id: existing.id } });
    revalidatePath("/shoots");
    revalidatePath("/s/brief");
    revalidatePath(`/s/studio/${session.studioSlug}`);
    return { ok: true, data: { blocked: false } };
  }

  await db.studioBlockedDate.create({
    data: {
      studioId: session.studioId,
      ymd: clean,
      note: note?.trim() || null,
    },
  });

  revalidatePath("/shoots");
  revalidatePath("/s/brief");
  revalidatePath(`/s/studio/${session.studioSlug}`);
  return { ok: true, data: { blocked: true } };
}

export async function blockDateRangeAction(input: {
  fromYmd: string;
  toYmd: string;
  note?: string;
}): Promise<ActionResult<{ added: number }>> {
  const session = await requireAdminSession();
  const from = input.fromYmd.trim();
  const to = input.toYmd.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    return { ok: false, error: "Вкажіть коректний період дат" };
  }
  if (to < from) {
    return { ok: false, error: "Кінцева дата має бути не раніше початкової" };
  }

  const startMs = Date.parse(`${from}T00:00:00Z`);
  const endMs = Date.parse(`${to}T00:00:00Z`);
  const daysDiff = Math.round((endMs - startMs) / 86_400_000);
  if (daysDiff > 120) {
    return { ok: false, error: "Можна заблокувати максимум 120 днів за один раз" };
  }

  const rows: Array<{ studioId: string; ymd: string; note: string | null }> = [];
  const cleanNote = input.note?.trim() || null;
  for (let i = 0; i <= daysDiff; i++) {
    const d = new Date(startMs + i * 86_400_000);
    const pad = (n: number) => String(n).padStart(2, "0");
    const ymd = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
    rows.push({
      studioId: session.studioId,
      ymd,
      note: cleanNote,
    });
  }

  const created = await db.studioBlockedDate.createMany({
    data: rows,
    skipDuplicates: true,
  });

  revalidatePath("/shoots");
  revalidatePath("/s/brief");
  revalidatePath(`/s/studio/${session.studioSlug}`);
  return { ok: true, data: { added: created.count } };
}
