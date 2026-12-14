"use server";

import { revalidatePath } from "next/cache";
import type { QuoteStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import {
  quoteInputSchema,
  servicePackageInputSchema,
  type ActionResult,
} from "@/lib/validations";

function parseJsonArray<T>(raw: FormDataEntryValue | null, fallback: T[]): T[] {
  if (typeof raw !== "string" || !raw.trim()) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

export async function createServicePackageAction(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdminSession();

  const parsed = servicePackageInputSchema.safeParse({
    name: formData.get("name")?.toString() ?? "",
    nameDe: formData.get("nameDe")?.toString(),
    nameEn: formData.get("nameEn")?.toString(),
    shootType: formData.get("shootType")?.toString(),
    description: formData.get("description")?.toString(),
    descriptionDe: formData.get("descriptionDe")?.toString(),
    descriptionEn: formData.get("descriptionEn")?.toString(),
    durationHours: formData.get("durationHours")?.toString(),
    deliverables: formData.get("deliverables")?.toString(),
    deliverablesDe: formData.get("deliverablesDe")?.toString(),
    deliverablesEn: formData.get("deliverablesEn")?.toString(),
    price: formData.get("price")?.toString() ?? "0",
    currency: formData.get("currency")?.toString() || "EUR",
    depositPercent: formData.get("depositPercent")?.toString() ?? "30",
    addons: parseJsonArray(formData.get("addonsJson"), []),
    isActive: formData.get("isActive") !== "false",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації пакета",
    };
  }

  const created = await db.servicePackage.create({
    data: {
      studioId: session.studioId,
      name: parsed.data.name,
      nameDe: parsed.data.nameDe,
      nameEn: parsed.data.nameEn,
      shootType: parsed.data.shootType,
      description: parsed.data.description,
      descriptionDe: parsed.data.descriptionDe,
      descriptionEn: parsed.data.descriptionEn,
      durationHours: parsed.data.durationHours,
      deliverables: parsed.data.deliverables,
      deliverablesDe: parsed.data.deliverablesDe,
      deliverablesEn: parsed.data.deliverablesEn,
      price: parsed.data.price,
      currency: parsed.data.currency,
      depositPercent: parsed.data.depositPercent,
      addons: parsed.data.addons,
      isActive: parsed.data.isActive,
    },
    select: { id: true },
  });

  revalidatePath("/offers");
  return { ok: true, data: created };
}

export async function updateServicePackageAction(
  id: string,
  formData: FormData
): Promise<ActionResult> {
  const session = await requireAdminSession();

  const parsed = servicePackageInputSchema.safeParse({
    name: formData.get("name")?.toString() ?? "",
    nameDe: formData.get("nameDe")?.toString(),
    nameEn: formData.get("nameEn")?.toString(),
    shootType: formData.get("shootType")?.toString(),
    description: formData.get("description")?.toString(),
    descriptionDe: formData.get("descriptionDe")?.toString(),
    descriptionEn: formData.get("descriptionEn")?.toString(),
    durationHours: formData.get("durationHours")?.toString(),
    deliverables: formData.get("deliverables")?.toString(),
    deliverablesDe: formData.get("deliverablesDe")?.toString(),
    deliverablesEn: formData.get("deliverablesEn")?.toString(),
    price: formData.get("price")?.toString() ?? "0",
    currency: formData.get("currency")?.toString() || "EUR",
    depositPercent: formData.get("depositPercent")?.toString() ?? "30",
    addons: parseJsonArray(formData.get("addonsJson"), []),
    isActive: formData.get("isActive") !== "false",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації пакета",
    };
  }

  await db.servicePackage.updateMany({
    where: { id, studioId: session.studioId },
    data: {
      name: parsed.data.name,
      nameDe: parsed.data.nameDe,
      nameEn: parsed.data.nameEn,
      shootType: parsed.data.shootType,
      description: parsed.data.description,
      descriptionDe: parsed.data.descriptionDe,
      descriptionEn: parsed.data.descriptionEn,
      durationHours: parsed.data.durationHours,
      deliverables: parsed.data.deliverables,
      deliverablesDe: parsed.data.deliverablesDe,
      deliverablesEn: parsed.data.deliverablesEn,
      price: parsed.data.price,
      currency: parsed.data.currency,
      depositPercent: parsed.data.depositPercent,
      addons: parsed.data.addons,
      isActive: parsed.data.isActive,
    },
  });

  revalidatePath("/offers");
  return { ok: true };
}

export async function deleteServicePackageAction(
  id: string
): Promise<ActionResult> {
  const session = await requireAdminSession();
  await db.servicePackage.deleteMany({ where: { id, studioId: session.studioId } });
  revalidatePath("/offers");
  return { ok: true };
}

export async function createQuoteAction(
  formData: FormData
): Promise<ActionResult<{ id: string; token: string }>> {
  const session = await requireAdminSession();

  const rawItems = parseJsonArray(formData.get("itemsJson"), []);
  const parsed = quoteInputSchema.safeParse({
    title: formData.get("title")?.toString() ?? "",
    clientId: formData.get("clientId")?.toString(),
    leadId: formData.get("leadId")?.toString(),
    clientName: formData.get("clientName")?.toString() ?? "",
    currency: formData.get("currency")?.toString() || "EUR",
    depositPercent: formData.get("depositPercent")?.toString() ?? "30",
    validUntil: formData.get("validUntil")?.toString(),
    notes: formData.get("notes")?.toString(),
    items: rawItems,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації пропозиції",
    };
  }

  const totalAmount = parsed.data.items
    .filter((i) => !i.isOptional || i.isSelected)
    .reduce((sum, i) => sum + i.price, 0);

  const created = await db.quote.create({
    data: {
      studioId: session.studioId,
      title: parsed.data.title,
      clientId: parsed.data.clientId,
      leadId: parsed.data.leadId,
      clientName: parsed.data.clientName,
      currency: parsed.data.currency,
      depositPercent: parsed.data.depositPercent,
      validUntil: parsed.data.validUntil,
      notes: parsed.data.notes,
      items: parsed.data.items,
      totalAmount,
      status: "SENT",
    },
    select: { id: true, token: true },
  });

  if (parsed.data.leadId) {
    await db.lead.updateMany({
      where: { id: parsed.data.leadId, studioId: session.studioId, status: "NEW" },
      data: { status: "PRICE_SENT", stageChangedAt: new Date() },
    });
    await db.clientActivity.create({
      data: {
        leadId: parsed.data.leadId,
        clientId: parsed.data.clientId,
        type: "MESSAGE",
        content: `Створено комерційну пропозицію «${parsed.data.title}» (${totalAmount.toFixed(0)} ${parsed.data.currency})`,
      },
    });
  }

  revalidatePath("/offers");
  revalidatePath("/leads");
  return { ok: true, data: created };
}

export async function updateQuoteStatusAction(
  id: string,
  status: QuoteStatus
): Promise<ActionResult> {
  const session = await requireAdminSession();

  await db.quote.updateMany({
    where: { id, studioId: session.studioId },
    data: { status },
  });

  revalidatePath("/offers");
  return { ok: true };
}

export async function deleteQuoteAction(id: string): Promise<ActionResult> {
  const session = await requireAdminSession();
  await db.quote.deleteMany({ where: { id, studioId: session.studioId } });
  revalidatePath("/offers");
  return { ok: true };
}

export async function convertQuoteToShootAction(
  quoteId: string,
  startTimeIso: string
): Promise<ActionResult<{ shootId: string }>> {
  const session = await requireAdminSession();

  const quote = await db.quote.findFirst({
    where: { id: quoteId, studioId: session.studioId },
    include: { lead: { select: { id: true, desiredDate: true, shoot: { select: { id: true } } } } },
  });
  if (!quote) {
    return { ok: false, error: "Пропозицію не знайдено" };
  }

  const parsedStart = new Date(startTimeIso);
  if (Number.isNaN(parsedStart.getTime())) {
    return { ok: false, error: "Вкажіть коректну дату та час зйомки" };
  }

  const result = await db.$transaction(async (tx) => {
    let resolvedClientId = quote.clientId;
    if (!resolvedClientId) {
      const createdClient = await tx.client.create({
        data: { studioId: quote.studioId, name: quote.clientName },
        select: { id: true },
      });
      resolvedClientId = createdClient.id;
    }

    const total = Number(quote.totalAmount);
    const deposit = Math.round((total * quote.depositPercent) / 100);
    const deliveryDeadline = new Date(parsedStart.getTime() + 14 * 86_400_000);

    const canLinkLead = Boolean(quote.leadId && !quote.lead?.shoot);

    const shoot = await tx.shoot.create({
      data: {
        studioId: quote.studioId,
        title: quote.title,
        status: "PLANNED",
        clientId: resolvedClientId,
        leadId: canLinkLead ? quote.leadId : null,
        startTime: parsedStart,
        deliveryDeadline,
        price: total,
        deposit,
        currency: quote.currency,
        clientNotes: quote.clientComment ?? quote.notes,
      },
      select: { id: true },
    });

    if (quote.leadId) {
      await tx.lead.update({
        where: { id: quote.leadId },
        data: {
          status: "BOOKED",
          clientId: resolvedClientId,
          estimatedPrice: total,
          currency: quote.currency,
          stageChangedAt: new Date(),
        },
      });
    }

    await tx.quote.update({
      where: { id: quote.id },
      data: {
        clientId: resolvedClientId,
        status: "ACCEPTED",
        acceptedAt: quote.acceptedAt ?? new Date(),
      },
    });

    return shoot;
  });

  revalidatePath("/offers");
  revalidatePath("/shoots");
  revalidatePath("/leads");
  revalidatePath("/clients");
  revalidatePath("/");
  return { ok: true, data: { shootId: result.id } };
}
