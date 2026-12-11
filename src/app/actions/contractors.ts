"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import { notifyCrewConfirmed } from "@/lib/telegram";
import {
  contractorInputSchema,
  shootContractorInputSchema,
  type ActionResult,
} from "@/lib/validations";

function extractContractorData(formData: FormData) {
  return {
    name: formData.get("name")?.toString() ?? "",
    role: formData.get("role")?.toString() ?? "",
    phone: formData.get("phone")?.toString(),
    telegram: formData.get("telegram")?.toString(),
    instagram: formData.get("instagram")?.toString(),
    notes: formData.get("notes")?.toString(),
  };
}

export async function createContractorAction(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  await requireAdminSession();

  const parsed = contractorInputSchema.safeParse(extractContractorData(formData));
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  const created = await db.contractor.create({
    data: parsed.data,
    select: { id: true },
  });

  revalidatePath("/contractors");
  revalidatePath("/shoots");
  return { ok: true, data: created };
}

export async function updateContractorAction(
  id: string,
  formData: FormData
): Promise<ActionResult> {
  await requireAdminSession();

  const parsed = contractorInputSchema.safeParse(extractContractorData(formData));
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  await db.contractor.update({
    where: { id },
    data: parsed.data,
  });

  revalidatePath("/contractors");
  revalidatePath("/shoots");
  return { ok: true };
}

export async function deleteContractorAction(id: string): Promise<ActionResult> {
  await requireAdminSession();

  const assignedCount = await db.shootContractor.count({
    where: { contractorId: id },
  });
  if (assignedCount > 0) {
    return {
      ok: false,
      error:
        "Неможливо видалити підрядника, поки він призначений на зйомки. Спочатку приберіть його зі зйомок.",
    };
  }

  await db.contractor.delete({ where: { id } });

  revalidatePath("/contractors");
  return { ok: true };
}

export async function assignCrewToShootAction(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  await requireAdminSession();

  const parsed = shootContractorInputSchema.safeParse({
    shootId: formData.get("shootId")?.toString() ?? "",
    contractorId: formData.get("contractorId")?.toString() ?? "",
    role: formData.get("role")?.toString() ?? "",
    callTime: formData.get("callTime")?.toString(),
    fee: formData.get("fee")?.toString() ?? "0",
    currency: formData.get("currency")?.toString() || "EUR",
    isPaid:
      formData.get("isPaid") === "on" || formData.get("isPaid") === "true",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  const created = await db.shootContractor.create({
    data: parsed.data,
    select: { id: true },
  });

  revalidatePath(`/shoots/${parsed.data.shootId}`);
  revalidatePath("/contractors");
  return { ok: true, data: created };
}

export async function toggleCrewPaidAction(
  shootContractorId: string,
  isPaid: boolean,
  shootId: string
): Promise<ActionResult> {
  await requireAdminSession();

  await db.shootContractor.update({
    where: { id: shootContractorId },
    data: { isPaid },
  });

  revalidatePath(`/shoots/${shootId}`);
  return { ok: true };
}

export async function removeCrewFromShootAction(
  shootContractorId: string,
  shootId: string
): Promise<ActionResult> {
  await requireAdminSession();

  await db.shootContractor.delete({
    where: { id: shootContractorId },
  });

  revalidatePath(`/shoots/${shootId}`);
  revalidatePath("/contractors");
  return { ok: true };
}

const tokenSchema = z.string().uuid("Некоректний токен доступу");

export async function confirmCrewAttendanceAction(
  accessToken: string
): Promise<ActionResult<{ confirmedAt: string }>> {
  const parsed = tokenSchema.safeParse(accessToken);
  if (!parsed.success) {
    return { ok: false, error: "Некоректне посилання підтвердження" };
  }

  const existing = await db.shootContractor.findUnique({
    where: { accessToken: parsed.data },
    select: {
      id: true,
      shootId: true,
      role: true,
      isConfirmed: true,
      confirmedAt: true,
      contractor: { select: { name: true } },
      shoot: { select: { title: true, startTime: true } },
    },
  });

  if (!existing) {
    return { ok: false, error: "Призначення не знайдено" };
  }

  const confirmedAt = existing.confirmedAt ?? new Date();
  if (!existing.isConfirmed) {
    await db.shootContractor.update({
      where: { id: existing.id },
      data: { isConfirmed: true, confirmedAt },
    });

    await notifyCrewConfirmed({
      shootId: existing.shootId,
      shootTitle: existing.shoot.title,
      startTime: existing.shoot.startTime,
      contractorName: existing.contractor.name,
      role: existing.role,
    });
  }

  revalidatePath(`/s/crew/${parsed.data}`);
  revalidatePath(`/shoots/${existing.shootId}`);
  return { ok: true, data: { confirmedAt: confirmedAt.toISOString() } };
}
