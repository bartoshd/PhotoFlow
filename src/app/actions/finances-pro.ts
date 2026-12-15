"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import { getStudioTimezone, reparseFormDate } from "@/lib/studio-timezone";
import { addCalendarMonthsDate } from "@/lib/utils";
import {
  giftCertificateDatesUpdateSchema,
  giftCertificateInputSchema,
  shootExtraInputSchema,
  type ActionResult,
} from "@/lib/validations";

export async function toggleShootTfpAction(
  shootId: string,
  isTfp: boolean
): Promise<ActionResult> {
  const session = await requireAdminSession();

  const updated = await db.shoot.updateMany({
    where: { id: shootId, studioId: session.studioId },
    data: {
      isTfp,
      ...(isTfp ? { price: 0, deposit: 0, isDepositPaid: false, isFullyPaid: false } : {}),
    },
  });

  if (updated.count === 0) {
    return { ok: false, error: "Зйомку не знайдено" };
  }

  revalidatePath(`/shoots/${shootId}`);
  revalidatePath("/shoots");
  revalidatePath("/finances");
  revalidatePath("/");
  return { ok: true };
}

export async function createShootExtraAction(
  formData: FormData
): Promise<ActionResult> {
  const session = await requireAdminSession();

  const parsed = shootExtraInputSchema.safeParse({
    shootId: formData.get("shootId")?.toString() ?? "",
    title: formData.get("title")?.toString() ?? "",
    amount: formData.get("amount")?.toString() ?? "",
    isPaid:
      formData.get("isPaid") === "on" || formData.get("isPaid") === "true",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації доплати",
    };
  }

  const ownedShoot = await db.shoot.findFirst({
    where: { id: parsed.data.shootId, studioId: session.studioId },
    select: { id: true },
  });
  if (!ownedShoot) {
    return { ok: false, error: "Зйомку не знайдено" };
  }

  await db.shootExtra.create({
    data: {
      shootId: parsed.data.shootId,
      title: parsed.data.title,
      amount: parsed.data.amount,
      isPaid: parsed.data.isPaid,
    },
  });

  revalidatePath(`/shoots/${parsed.data.shootId}`);
  revalidatePath("/finances");
  return { ok: true };
}

export async function toggleShootExtraPaidAction(
  extraId: string,
  isPaid: boolean,
  shootId: string
): Promise<ActionResult> {
  const session = await requireAdminSession();

  await db.shootExtra.updateMany({
    where: { id: extraId, shoot: { studioId: session.studioId } },
    data: { isPaid },
  });

  revalidatePath(`/shoots/${shootId}`);
  revalidatePath("/finances");
  return { ok: true };
}

export async function deleteShootExtraAction(
  extraId: string,
  shootId: string
): Promise<ActionResult> {
  const session = await requireAdminSession();

  await db.shootExtra.deleteMany({
    where: { id: extraId, shoot: { studioId: session.studioId } },
  });

  revalidatePath(`/shoots/${shootId}`);
  revalidatePath("/finances");
  return { ok: true };
}

export async function createGiftCertificateAction(
  formData: FormData
): Promise<ActionResult<{ id: string; code: string }>> {
  const session = await requireAdminSession();
  const tz = await getStudioTimezone(session.studioId);

  const parsed = giftCertificateInputSchema.safeParse({
    buyerName: formData.get("buyerName")?.toString() ?? "",
    recipientName: formData.get("recipientName")?.toString() ?? "",
    serviceLabel: formData.get("serviceLabel")?.toString() ?? "",
    amount: formData.get("amount")?.toString() ?? "",
    currency: formData.get("currency")?.toString() || "EUR",
    language: formData.get("language")?.toString() || "uk",
    issuedAt: reparseFormDate(formData.get("issuedAt"), tz),
    expiresAt: reparseFormDate(formData.get("expiresAt"), tz),
    noExpiry: formData.get("noExpiry") === "true",
    isPaid:
      formData.get("isPaid") === "on" || formData.get("isPaid") === "true",
    notes: formData.get("notes")?.toString(),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації сертифіката",
    };
  }

  const resolvedIssuedAt = parsed.data.issuedAt ?? new Date();
  const resolvedExpiresAt = parsed.data.noExpiry
    ? null
    : (parsed.data.expiresAt ?? addCalendarMonthsDate(resolvedIssuedAt, 6));

  const created = await db.$transaction(async (tx) => {
    const settings = await tx.studioSettings.upsert({
      where: { studioId: session.studioId },
      create: { studioId: session.studioId },
      update: {},
      select: { nextCertificateNumber: true },
    });

    const year = resolvedIssuedAt.getUTCFullYear();
    const code = `CERT-${year}-${String(settings.nextCertificateNumber).padStart(3, "0")}`;

    await tx.studioSettings.update({
      where: { studioId: session.studioId },
      data: { nextCertificateNumber: { increment: 1 } },
    });

    return tx.giftCertificate.create({
      data: {
        studioId: session.studioId,
        code,
        buyerName: parsed.data.buyerName,
        recipientName: parsed.data.recipientName,
        serviceLabel: parsed.data.serviceLabel,
        amount: parsed.data.amount,
        currency: parsed.data.currency,
        language: parsed.data.language,
        issuedAt: resolvedIssuedAt,
        expiresAt: resolvedExpiresAt,
        isPaid: parsed.data.isPaid,
        notes: parsed.data.notes ?? null,
      },
      select: { id: true, code: true },
    });
  });

  revalidatePath("/finances");
  return { ok: true, data: created };
}

export async function updateGiftCertificateDatesAction(input: {
  id: string;
  issuedAt: string;
  expiresAt: string | null;
}): Promise<ActionResult> {
  const session = await requireAdminSession();
  const tz = await getStudioTimezone(session.studioId);

  const parsed = giftCertificateDatesUpdateSchema.safeParse({
    id: input.id,
    issuedAt: reparseFormDate(input.issuedAt, tz) ?? "",
    expiresAt: input.expiresAt ? reparseFormDate(input.expiresAt, tz) : undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації дат сертифіката",
    };
  }

  const updated = await db.giftCertificate.updateMany({
    where: { id: parsed.data.id, studioId: session.studioId },
    data: {
      issuedAt: parsed.data.issuedAt,
      expiresAt: input.expiresAt ? parsed.data.expiresAt : null,
    },
  });

  if (updated.count === 0) {
    return { ok: false, error: "Сертифікат не знайдено" };
  }

  revalidatePath("/finances");
  revalidatePath(`/s/certificate/${parsed.data.id}`);
  return { ok: true };
}

export async function toggleGiftCertificatePaidAction(
  id: string,
  isPaid: boolean
): Promise<ActionResult> {
  const session = await requireAdminSession();

  await db.giftCertificate.updateMany({
    where: { id, studioId: session.studioId },
    data: { isPaid },
  });

  revalidatePath("/finances");
  return { ok: true };
}

export async function redeemGiftCertificateAction(
  certificateId: string,
  shootId: string
): Promise<ActionResult> {
  const session = await requireAdminSession();

  const [cert, shoot] = await Promise.all([
    db.giftCertificate.findFirst({
      where: {
        id: certificateId,
        studioId: session.studioId,
        redeemedShootId: null,
      },
    }),
    db.shoot.findFirst({
      where: { id: shootId, studioId: session.studioId },
      select: { id: true, price: true },
    }),
  ]);

  if (!cert) {
    return { ok: false, error: "Сертифікат не знайдено або вже погашено" };
  }
  if (!shoot) {
    return { ok: false, error: "Зйомку не знайдено" };
  }

  await db.$transaction(async (tx) => {
    await tx.giftCertificate.update({
      where: { id: cert.id },
      data: {
        redeemedShootId: shoot.id,
        redeemedAt: new Date(),
        isPaid: true,
      },
    });

    await tx.shoot.update({
      where: { id: shoot.id },
      data: {
        isFullyPaid: true,
        isDepositPaid: true,
      },
    });
  });

  revalidatePath(`/shoots/${shootId}`);
  revalidatePath("/shoots");
  revalidatePath("/finances");
  revalidatePath("/");
  return { ok: true };
}

export async function deleteGiftCertificateAction(
  id: string
): Promise<ActionResult> {
  const session = await requireAdminSession();

  await db.giftCertificate.deleteMany({
    where: { id, studioId: session.studioId },
  });

  revalidatePath("/finances");
  return { ok: true };
}
