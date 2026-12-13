"use server";

import { revalidatePath } from "next/cache";
import type { ShootStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { pushClientToGoogleSheets } from "@/lib/google-sheets";
import { requireAdminSession } from "@/lib/server-auth";
import { getStudioTimezone, reparseFormDate } from "@/lib/studio-timezone";
import {
  expenseInputSchema,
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
    locationName: formData.get("locationName")?.toString(),
    locationAddress: formData.get("locationAddress")?.toString(),
    locationMapsUrl: formData.get("locationMapsUrl")?.toString(),
    clientNotes: formData.get("clientNotes")?.toString(),
    crewNotes: formData.get("crewNotes")?.toString(),
    price: formData.get("price")?.toString() ?? "0",
    deposit: formData.get("deposit")?.toString() ?? "0",
    isDepositPaid: formData.get("isDepositPaid") === "on" || formData.get("isDepositPaid") === "true",
    isFullyPaid: formData.get("isFullyPaid") === "on" || formData.get("isFullyPaid") === "true",
    currency: formData.get("currency")?.toString() || "EUR",
  };
}

export async function createShootAction(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  await requireAdminSession();
  const tz = await getStudioTimezone();

  const parsed = shootInputSchema.safeParse(extractShootData(formData, tz));
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  const created = await db.shoot.create({
    data: parsed.data,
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
  await requireAdminSession();
  const tz = await getStudioTimezone();

  const parsed = shootInputSchema.safeParse(extractShootData(formData, tz));
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  const existing = await db.shoot.findUnique({
    where: { id },
    select: { startTime: true },
  });
  const startTimeChanged =
    existing && existing.startTime.getTime() !== parsed.data.startTime.getTime();

  await db.shoot.update({
    where: { id },
    data: {
      ...parsed.data,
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
  await requireAdminSession();
  const tz = await getStudioTimezone();

  const parsed = shootScheduleLocationSchema.safeParse({
    startTime: reparseFormDate(formData.get("startTime"), tz) ?? "",
    endTime: reparseFormDate(formData.get("endTime"), tz),
    deliveryDeadline: reparseFormDate(formData.get("deliveryDeadline"), tz),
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

  const existing = await db.shoot.findUnique({
    where: { id },
    select: { startTime: true, clientId: true, clientToken: true },
  });
  if (!existing) {
    return { ok: false, error: "Зйомку не знайдено" };
  }

  const startTimeChanged =
    existing.startTime.getTime() !== parsed.data.startTime.getTime();

  await db.shoot.update({
    where: { id },
    data: {
      ...parsed.data,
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
  await requireAdminSession();

  const parsed = shootStatusSchema.safeParse(status);
  if (!parsed.success) {
    return { ok: false, error: "Некоректний статус зйомки" };
  }

  await db.shoot.update({
    where: { id },
    data: { status: parsed.data },
  });

  revalidatePath("/shoots");
  revalidatePath(`/shoots/${id}`);
  revalidatePath("/");
  return { ok: true };
}

export async function deleteShootAction(id: string): Promise<ActionResult> {
  await requireAdminSession();

  await db.shoot.delete({ where: { id } });

  revalidatePath("/shoots");
  revalidatePath("/clients");
  revalidatePath("/leads");
  revalidatePath("/");
  return { ok: true };
}

export async function createExpenseAction(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  await requireAdminSession();

  const parsed = expenseInputSchema.safeParse({
    shootId: formData.get("shootId")?.toString(),
    title: formData.get("title")?.toString() ?? "",
    amount: formData.get("amount")?.toString() ?? "",
    currency: formData.get("currency")?.toString() || "EUR",
    isPaid: formData.get("isPaid") === "on" || formData.get("isPaid") === "true",
    date: formData.get("date")?.toString(),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  const created = await db.expense.create({
    data: parsed.data,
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
  await requireAdminSession();

  await db.expense.update({
    where: { id: expenseId },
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
  await requireAdminSession();

  await db.expense.delete({ where: { id: expenseId } });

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
  await requireAdminSession();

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

  await db.shoot.update({
    where: { id: shootId },
    data,
  });

  revalidatePath("/finances");
  revalidatePath("/shoots");
  revalidatePath(`/shoots/${shootId}`);
  revalidatePath("/");
  return { ok: true };
}
