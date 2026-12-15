"use server";

import { revalidatePath } from "next/cache";
import type { LeadStatus } from "@prisma/client";
import { uk } from "@/lib/i18n/uk";
import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import { getStudioTimezone, reparseFormDate } from "@/lib/studio-timezone";
import { parseStudioDateInput } from "@/lib/timezone";
import {
  convertLeadToShootSchema,
  leadInputSchema,
  leadStatusSchema,
  type ActionResult,
} from "@/lib/validations";

function extractLeadData(formData: FormData, timeZone: string) {
  return {
    title: formData.get("title")?.toString() ?? "",
    clientId: formData.get("clientId")?.toString(),
    newClientName: formData.get("newClientName")?.toString(),
    status: formData.get("status")?.toString() || "NEW",
    source: formData.get("source")?.toString(),
    estimatedPrice: formData.get("estimatedPrice")?.toString(),
    currency: formData.get("currency")?.toString() || "EUR",
    desiredDate: reparseFormDate(formData.get("desiredDate"), timeZone),
    nextActionAt: reparseFormDate(formData.get("nextActionAt"), timeZone),
    nextActionNote: formData.get("nextActionNote")?.toString(),
    lostReason: formData.get("lostReason")?.toString(),
    notes: formData.get("notes")?.toString(),
  };
}

export async function createLeadAction(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdminSession();
  const tz = await getStudioTimezone(session.studioId);

  const parsed = leadInputSchema.safeParse(extractLeadData(formData, tz));
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  const { newClientName, clientId: rawClientId, ...leadData } = parsed.data;

  const created = await db.$transaction(async (tx) => {
    let resolvedClientId: string | null | undefined = rawClientId;
    if (resolvedClientId) {
      const owned = await tx.client.findFirst({
        where: { id: resolvedClientId, studioId: session.studioId },
        select: { id: true },
      });
      if (!owned) resolvedClientId = undefined;
    }
    if (!resolvedClientId && newClientName) {
      const client = await tx.client.create({
        data: { studioId: session.studioId, name: newClientName },
        select: { id: true },
      });
      resolvedClientId = client.id;
    }

    const lead = await tx.lead.create({
      data: {
        studioId: session.studioId,
        ...leadData,
        clientId: resolvedClientId,
        stageChangedAt: new Date(),
      },
      select: { id: true },
    });

    await tx.clientActivity.create({
      data: {
        leadId: lead.id,
        clientId: resolvedClientId,
        type: "STATUS_CHANGE",
        content: `Створено лід (${uk.leads.statuses[leadData.status]})`,
      },
    });

    return lead;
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
  const session = await requireAdminSession();
  const tz = await getStudioTimezone(session.studioId);

  const parsed = leadInputSchema.safeParse(extractLeadData(formData, tz));
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  const { newClientName, clientId: rawClientId, ...leadData } = parsed.data;

  const previous = await db.lead.findFirst({
    where: { id, studioId: session.studioId },
    select: { status: true },
  });
  if (!previous) {
    return { ok: false, error: "Лід не знайдено" };
  }

  await db.$transaction(async (tx) => {
    let resolvedClientId: string | null | undefined = rawClientId;
    if (resolvedClientId) {
      const owned = await tx.client.findFirst({
        where: { id: resolvedClientId, studioId: session.studioId },
        select: { id: true },
      });
      if (!owned) resolvedClientId = undefined;
    }
    if (!resolvedClientId && newClientName) {
      const client = await tx.client.create({
        data: { studioId: session.studioId, name: newClientName },
        select: { id: true },
      });
      resolvedClientId = client.id;
    }

    const statusChanged = previous.status !== leadData.status;
    const resolvedLostReason =
      leadData.status === "LOST" ? leadData.lostReason : null;

    await tx.lead.update({
      where: { id },
      data: {
        ...leadData,
        lostReason: resolvedLostReason,
        clientId: resolvedClientId,
        ...(statusChanged ? { stageChangedAt: new Date() } : {}),
      },
    });

    if (statusChanged) {
      await tx.clientActivity.create({
        data: {
          leadId: id,
          clientId: resolvedClientId,
          type: "STATUS_CHANGE",
          content: `Етап змінено: ${uk.leads.statuses[previous.status]} → ${uk.leads.statuses[leadData.status]}${resolvedLostReason ? ` (${resolvedLostReason})` : ""}`,
        },
      });
    }
  });

  revalidatePath("/leads");
  revalidatePath("/clients");
  revalidatePath("/");
  return { ok: true };
}

export async function updateLeadStatusAction(
  id: string,
  status: LeadStatus,
  lostReason?: string | null
): Promise<ActionResult> {
  const session = await requireAdminSession();

  const parsed = leadStatusSchema.safeParse(status);
  if (!parsed.success) {
    return { ok: false, error: "Некоректний статус ліда" };
  }

  const existing = await db.lead.findFirst({
    where: { id, studioId: session.studioId },
    select: { status: true, clientId: true },
  });
  if (!existing) {
    return { ok: false, error: "Лід не знайдено" };
  }

  const cleanReason =
    parsed.data === "LOST" ? lostReason?.trim() || undefined : null;

  await db.$transaction(async (tx) => {
    await tx.lead.update({
      where: { id },
      data: {
        status: parsed.data,
        stageChangedAt: new Date(),
        ...(cleanReason !== undefined ? { lostReason: cleanReason } : {}),
      },
    });
    if (existing && existing.status !== parsed.data) {
      await tx.clientActivity.create({
        data: {
          leadId: id,
          clientId: existing.clientId,
          type: "STATUS_CHANGE",
          content: `Етап змінено: ${uk.leads.statuses[existing.status]} → ${uk.leads.statuses[parsed.data]}${cleanReason ? ` (${cleanReason})` : ""}`,
        },
      });
    }
  });

  revalidatePath("/leads");
  revalidatePath("/");
  return { ok: true };
}

export async function quickSetLeadNextAction(input: {
  leadId: string;
  nextActionAt: string | null;
  nextActionNote?: string | null;
}): Promise<ActionResult<{ nextActionAt: string | null; nextActionNote: string | null }>> {
  const session = await requireAdminSession();
  const tz = await getStudioTimezone(session.studioId);

  const existing = await db.lead.findFirst({
    where: { id: input.leadId, studioId: session.studioId },
    select: { id: true, clientId: true },
  });
  if (!existing) {
    return { ok: false, error: "Лід не знайдено" };
  }

  let parsedDate: Date | null = null;
  if (input.nextActionAt && input.nextActionAt.trim()) {
    const reparsed = reparseFormDate(input.nextActionAt.trim(), tz);
    parsedDate = reparsed ? parseStudioDateInput(reparsed) : null;
    if (!parsedDate) {
      return { ok: false, error: "Некоректна дата наступного кроку" };
    }
  }
  const cleanNote = input.nextActionNote?.trim() || null;

  await db.$transaction(async (tx) => {
    await tx.lead.update({
      where: { id: input.leadId },
      data: {
        nextActionAt: parsedDate,
        nextActionNote: parsedDate ? cleanNote : null,
      },
    });
    await tx.clientActivity.create({
      data: {
        leadId: input.leadId,
        clientId: existing.clientId,
        type: "NOTE",
        content: parsedDate
          ? `Наступний крок заплановано на ${input.nextActionAt}${cleanNote ? `: ${cleanNote}` : ""}`
          : "Нагадування по ліду знято",
      },
    });
  });

  revalidatePath("/leads");
  revalidatePath("/");
  return {
    ok: true,
    data: {
      nextActionAt: parsedDate ? parsedDate.toISOString() : null,
      nextActionNote: parsedDate ? cleanNote : null,
    },
  };
}

export async function deleteLeadAction(id: string): Promise<ActionResult> {
  const session = await requireAdminSession();

  await db.lead.deleteMany({ where: { id, studioId: session.studioId } });

  revalidatePath("/leads");
  revalidatePath("/");
  return { ok: true };
}

export async function convertLeadToShootAction(
  formData: FormData
): Promise<ActionResult<{ shootId: string }>> {
  const session = await requireAdminSession();
  const tz = await getStudioTimezone(session.studioId);

  const parsed = convertLeadToShootSchema.safeParse({
    leadId: formData.get("leadId")?.toString() ?? "",
    title: formData.get("title")?.toString() ?? "",
    clientId: formData.get("clientId")?.toString(),
    newClientName: formData.get("newClientName")?.toString(),
    shootType: formData.get("shootType")?.toString(),
    startTime: reparseFormDate(formData.get("startTime"), tz) ?? "",
    endTime: reparseFormDate(formData.get("endTime"), tz),
    deliveryDeadline: reparseFormDate(formData.get("deliveryDeadline"), tz),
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
      const lead = await tx.lead.findFirst({
        where: { id: data.leadId, studioId: session.studioId },
        include: { shoot: { select: { id: true } } },
      });

      if (!lead) {
        throw new Error("Лід не знайдено");
      }
      if (lead.shoot) {
        throw new Error("Цей лід вже конвертовано у зйомку");
      }

      let resolvedClientId = data.clientId ?? lead.clientId;
      if (resolvedClientId) {
        const owned = await tx.client.findFirst({
          where: { id: resolvedClientId, studioId: session.studioId },
          select: { id: true },
        });
        if (!owned) resolvedClientId = null;
      }
      if (!resolvedClientId && data.newClientName) {
        const createdClient = await tx.client.create({
          data: { studioId: session.studioId, name: data.newClientName },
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
          studioId: session.studioId,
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
