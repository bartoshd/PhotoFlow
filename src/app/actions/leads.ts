"use server";

import { revalidatePath } from "next/cache";
import type { LeadStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import {
  convertLeadToShootSchema,
  leadInputSchema,
  leadStatusSchema,
  type ActionResult,
} from "@/lib/validations";

function extractLeadData(formData: FormData) {
  return {
    title: formData.get("title")?.toString() ?? "",
    clientId: formData.get("clientId")?.toString(),
    newClientName: formData.get("newClientName")?.toString(),
    status: formData.get("status")?.toString() || "NEW",
    source: formData.get("source")?.toString(),
    estimatedPrice: formData.get("estimatedPrice")?.toString(),
    currency: formData.get("currency")?.toString() || "EUR",
    desiredDate: formData.get("desiredDate")?.toString(),
    notes: formData.get("notes")?.toString(),
  };
}

export async function createLeadAction(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  await requireAdminSession();

  const parsed = leadInputSchema.safeParse(extractLeadData(formData));
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  const { newClientName, clientId: rawClientId, ...leadData } = parsed.data;

  const created = await db.$transaction(async (tx) => {
    let resolvedClientId = rawClientId;
    if (!resolvedClientId && newClientName) {
      const client = await tx.client.create({
        data: { name: newClientName },
        select: { id: true },
      });
      resolvedClientId = client.id;
    }

    return tx.lead.create({
      data: {
        ...leadData,
        clientId: resolvedClientId,
      },
      select: { id: true },
    });
  });

  revalidatePath("/leads");
  revalidatePath("/clients");
  revalidatePath("/");
  return { ok: true, data: created };
}

export async function updateLeadAction(
  id: string,
  formData: FormData
): Promise<ActionResult> {
  await requireAdminSession();

  const parsed = leadInputSchema.safeParse(extractLeadData(formData));
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  const { newClientName, clientId: rawClientId, ...leadData } = parsed.data;

  await db.$transaction(async (tx) => {
    let resolvedClientId = rawClientId;
    if (!resolvedClientId && newClientName) {
      const client = await tx.client.create({
        data: { name: newClientName },
        select: { id: true },
      });
      resolvedClientId = client.id;
    }

    await tx.lead.update({
      where: { id },
      data: {
        ...leadData,
        clientId: resolvedClientId,
      },
    });
  });

  revalidatePath("/leads");
  revalidatePath("/clients");
  revalidatePath("/");
  return { ok: true };
}

export async function updateLeadStatusAction(
  id: string,
  status: LeadStatus
): Promise<ActionResult> {
  await requireAdminSession();

  const parsed = leadStatusSchema.safeParse(status);
  if (!parsed.success) {
    return { ok: false, error: "Некоректний статус ліда" };
  }

  await db.lead.update({
    where: { id },
    data: { status: parsed.data },
  });

  revalidatePath("/leads");
  revalidatePath("/");
  return { ok: true };
}

export async function deleteLeadAction(id: string): Promise<ActionResult> {
  await requireAdminSession();

  await db.lead.delete({ where: { id } });

  revalidatePath("/leads");
  revalidatePath("/");
  return { ok: true };
}

export async function convertLeadToShootAction(
  formData: FormData
): Promise<ActionResult<{ shootId: string }>> {
  await requireAdminSession();

  const parsed = convertLeadToShootSchema.safeParse({
    leadId: formData.get("leadId")?.toString() ?? "",
    title: formData.get("title")?.toString() ?? "",
    clientId: formData.get("clientId")?.toString(),
    newClientName: formData.get("newClientName")?.toString(),
    shootType: formData.get("shootType")?.toString(),
    startTime: formData.get("startTime")?.toString() ?? "",
    endTime: formData.get("endTime")?.toString(),
    deliveryDeadline: formData.get("deliveryDeadline")?.toString(),
    locationName: formData.get("locationName")?.toString(),
    price: formData.get("price")?.toString() ?? "0",
    deposit: formData.get("deposit")?.toString() ?? "0",
    currency: formData.get("currency")?.toString() || "EUR",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  const data = parsed.data;

  try {
    const shoot = await db.$transaction(async (tx) => {
      const lead = await tx.lead.findUnique({
        where: { id: data.leadId },
        include: { shoot: { select: { id: true } } },
      });

      if (!lead) {
        throw new Error("Лід не знайдено");
      }
      if (lead.shoot) {
        throw new Error("Цей лід вже конвертовано у зйомку");
      }

      let resolvedClientId = data.clientId ?? lead.clientId;
      if (!resolvedClientId && data.newClientName) {
        const createdClient = await tx.client.create({
          data: { name: data.newClientName },
          select: { id: true },
        });
        resolvedClientId = createdClient.id;
      }

      if (!resolvedClientId) {
        throw new Error("Оберіть існуючого клієнта або вкажіть ім'я нового клієнта");
      }

      await tx.lead.update({
        where: { id: lead.id },
        data: {
          status: "BOOKED",
          clientId: resolvedClientId,
        },
      });

      return tx.shoot.create({
        data: {
          title: data.title,
          shootType: data.shootType,
          status: "PLANNED",
          clientId: resolvedClientId,
          leadId: lead.id,
          startTime: data.startTime,
          endTime: data.endTime,
          deliveryDeadline: data.deliveryDeadline,
          locationName: data.locationName,
          price: data.price,
          deposit: data.deposit,
          currency: data.currency,
          clientNotes: lead.notes,
        },
        select: { id: true },
      });
    });

    revalidatePath("/leads");
    revalidatePath("/shoots");
    revalidatePath("/clients");
    revalidatePath("/");

    return { ok: true, data: { shootId: shoot.id } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Не вдалося конвертувати лід",
    };
  }
}
