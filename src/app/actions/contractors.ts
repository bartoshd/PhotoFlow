"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import { getStudioTimezone, reparseFormDate } from "@/lib/studio-timezone";
import { resolveClientAvatarUrl } from "@/lib/social-avatar";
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
    facebook: formData.get("facebook")?.toString(),
    avatarUrl: formData.get("avatarUrl")?.toString(),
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

  let avatarUrl = parsed.data.avatarUrl;
  if (!avatarUrl && (parsed.data.instagram || parsed.data.facebook)) {
    avatarUrl = await resolveClientAvatarUrl({
      instagram: parsed.data.instagram,
      facebook: parsed.data.facebook,
    });
  }

  const created = await db.contractor.create({
    data: {
      ...parsed.data,
      avatarUrl,
    },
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

  let avatarUrl = parsed.data.avatarUrl;
  if (!avatarUrl && (parsed.data.instagram || parsed.data.facebook)) {
    avatarUrl = await resolveClientAvatarUrl({
      instagram: parsed.data.instagram,
      facebook: parsed.data.facebook,
    });
  }

  await db.contractor.update({
    where: { id },
    data: {
      ...parsed.data,
      avatarUrl,
    },
  });

  revalidatePath("/contractors");
  revalidatePath("/shoots");
  return { ok: true };
}

export async function refreshContractorAvatarAction(
  id: string
): Promise<ActionResult<{ avatarUrl: string | null }>> {
  await requireAdminSession();

  const contractor = await db.contractor.findUnique({
    where: { id },
    select: { instagram: true, facebook: true },
  });
  if (!contractor) {
    return { ok: false, error: "Підрядника не знайдено" };
  }
  if (!contractor.instagram && !contractor.facebook) {
    return {
      ok: false,
      error: "Додайте Instagram або Facebook, щоб підтягнути фото профілю",
    };
  }

  const resolved = await resolveClientAvatarUrl({
    instagram: contractor.instagram,
    facebook: contractor.facebook,
  });

  if (!resolved) {
    return {
      ok: false,
      error:
        "Instagram/Facebook зараз не віддає публічне фото. Можна вставити URL фото вручну в редагуванні.",
    };
  }

  await db.contractor.update({
    where: { id },
    data: { avatarUrl: resolved },
  });

  revalidatePath("/contractors");
  revalidatePath("/shoots");
  return { ok: true, data: { avatarUrl: resolved } };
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
  const tz = await getStudioTimezone();

  const parsed = shootContractorInputSchema.safeParse({
    shootId: formData.get("shootId")?.toString() ?? "",
    contractorId: formData.get("contractorId")?.toString() ?? "",
    role: formData.get("role")?.toString() ?? "",
    callTime: reparseFormDate(formData.get("callTime"), tz),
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
