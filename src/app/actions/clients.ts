"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { pushClientToGoogleSheets } from "@/lib/google-sheets";
import { requireAdminSession } from "@/lib/server-auth";
import { resolveClientAvatarUrl } from "@/lib/social-avatar";
import { getStudioTimezone, reparseFormDate } from "@/lib/studio-timezone";
import { parseStudioDateInput } from "@/lib/timezone";
import {
  clientActivityInputSchema,
  clientInputSchema,
  type ActionResult,
} from "@/lib/validations";

function extractFieldData(formData: FormData) {
  return {
    type: formData.get("type") ?? "INDIVIDUAL",
    name: formData.get("name") ?? "",
    companyName: formData.get("companyName")?.toString(),
    billingAddress: formData.get("billingAddress")?.toString(),
    email: formData.get("email")?.toString(),
    phone: formData.get("phone")?.toString(),
    whatsapp: formData.get("whatsapp")?.toString(),
    telegram: formData.get("telegram")?.toString(),
    instagram: formData.get("instagram")?.toString(),
    facebook: formData.get("facebook")?.toString(),
    avatarUrl: formData.get("avatarUrl")?.toString(),
    language: formData.get("language")?.toString(),
    birthDate: formData.get("birthDate")?.toString(),
    followUpAt: formData.get("followUpAt")?.toString(),
    followUpNote: formData.get("followUpNote")?.toString(),
    portfolioConsent:
      formData.get("portfolioConsent") === "true" ||
      formData.get("portfolioConsent") === "on",
    tags: formData.get("tags")?.toString() ?? "",
    notes: formData.get("notes")?.toString(),
  };
}

export async function createClientAction(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdminSession();

  const parsed = clientInputSchema.safeParse(extractFieldData(formData));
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

  const created = await db.client.create({
    data: {
      studioId: session.studioId,
      ...parsed.data,
      portfolioConsentAt: parsed.data.portfolioConsent ? new Date() : null,
      avatarUrl,
      activities: {
        create: {
          type: "NOTE",
          content: "Клієнта додано в базу",
        },
      },
    },
    select: { id: true },
  });

  await pushClientToGoogleSheets(created.id);

  revalidatePath("/clients");
  revalidatePath("/leads");
  revalidatePath("/shoots");
  return { ok: true, data: created };
}

export async function updateClientAction(
  id: string,
  formData: FormData
): Promise<ActionResult> {
  const session = await requireAdminSession();

  const existing = await db.client.findFirst({
    where: { id, studioId: session.studioId },
    select: { id: true, portfolioConsent: true, portfolioConsentAt: true },
  });
  if (!existing) {
    return { ok: false, error: "Клієнта не знайдено" };
  }

  const parsed = clientInputSchema.safeParse(extractFieldData(formData));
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

  const consentChanged =
    existing.portfolioConsent !== parsed.data.portfolioConsent;

  await db.client.update({
    where: { id },
    data: {
      ...parsed.data,
      portfolioConsentAt: consentChanged
        ? new Date()
        : existing.portfolioConsentAt,
      avatarUrl,
      syncUpdatedAt: new Date(),
    },
  });

  await pushClientToGoogleSheets(id);

  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  revalidatePath("/leads");
  revalidatePath("/shoots");
  return { ok: true };
}

export async function refreshClientAvatarAction(
  id: string
): Promise<ActionResult<{ avatarUrl: string | null }>> {
  const session = await requireAdminSession();

  const client = await db.client.findFirst({
    where: { id, studioId: session.studioId },
    select: { instagram: true, facebook: true },
  });
  if (!client) {
    return { ok: false, error: "Клієнта не знайдено" };
  }
  if (!client.instagram && !client.facebook) {
    return {
      ok: false,
      error: "Додайте Instagram або Facebook, щоб підтягнути фото профілю",
    };
  }

  const resolved = await resolveClientAvatarUrl({
    instagram: client.instagram,
    facebook: client.facebook,
  });

  if (!resolved) {
    return {
      ok: false,
      error:
        "Instagram/Facebook зараз не віддає публічне фото профілю. Можна вставити URL аватарки вручну в редагуванні.",
    };
  }

  await db.client.update({
    where: { id },
    data: { avatarUrl: resolved },
  });

  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  revalidatePath("/leads");
  return { ok: true, data: { avatarUrl: resolved } };
}

export async function deleteClientAction(id: string): Promise<ActionResult> {
  const session = await requireAdminSession();

  const existing = await db.client.findFirst({
    where: { id, studioId: session.studioId },
    select: { id: true },
  });
  if (!existing) {
    return { ok: false, error: "Клієнта не знайдено" };
  }

  const shootsCount = await db.shoot.count({
    where: { clientId: id, studioId: session.studioId },
  });
  if (shootsCount > 0) {
    return {
      ok: false,
      error: `Неможливо видалити клієнта, поки в нього є зйомки (${shootsCount}). Натисніть «Обʼєднати» і перенесіть зйомки на іншого клієнта або видаліть зйомки.`,
    };
  }

  await db.client.delete({ where: { id } });

  revalidatePath("/clients");
  revalidatePath("/leads");
  revalidatePath("/shoots");
  revalidatePath("/");
  return { ok: true };
}

export async function mergeClientsAction(input: {
  sourceClientId: string;
  targetClientId: string;
}): Promise<ActionResult<{ targetClientId: string; movedShoots: number }>> {
  const session = await requireAdminSession();
  const studioId = session.studioId;
  const { sourceClientId, targetClientId } = input;

  if (!sourceClientId || !targetClientId) {
    return { ok: false, error: "Оберіть цільового клієнта для обʼєднання" };
  }
  if (sourceClientId === targetClientId) {
    return { ok: false, error: "Не можна обʼєднати клієнта самого з собою" };
  }

  const [source, target] = await Promise.all([
    db.client.findFirst({ where: { id: sourceClientId, studioId } }),
    db.client.findFirst({ where: { id: targetClientId, studioId } }),
  ]);

  if (!source || !target) {
    return { ok: false, error: "Одного з клієнтів не знайдено" };
  }

  const mergedTags = Array.from(new Set([...(target.tags ?? []), ...(source.tags ?? [])]));
  let mergedNotes = target.notes ?? null;
  if (source.notes && source.notes.trim()) {
    if (!mergedNotes || !mergedNotes.trim()) {
      mergedNotes = source.notes.trim();
    } else if (!mergedNotes.includes(source.notes.trim())) {
      mergedNotes = `${mergedNotes.trim()}\n\n[З дубля «${source.name}»]:\n${source.notes.trim()}`;
    }
  }

  const { movedShoots } = await db.$transaction(async (tx) => {
    const shootsRes = await tx.shoot.updateMany({
      where: { clientId: sourceClientId, studioId },
      data: { clientId: targetClientId },
    });

    await tx.lead.updateMany({
      where: { clientId: sourceClientId, studioId },
      data: { clientId: targetClientId },
    });

    await tx.quote.updateMany({
      where: { clientId: sourceClientId, studioId },
      data: { clientId: targetClientId },
    });

    await tx.shootBrief.updateMany({
      where: { clientId: sourceClientId, studioId },
      data: { clientId: targetClientId },
    });

    await tx.clientActivity.updateMany({
      where: { clientId: sourceClientId },
      data: { clientId: targetClientId },
    });

    await tx.albumProject.updateMany({
      where: { clientId: sourceClientId, studioId },
      data: { clientId: targetClientId },
    });

    await tx.client.update({
      where: { id: targetClientId },
      data: {
        email: target.email || source.email,
        phone: target.phone || source.phone,
        whatsapp: target.whatsapp || source.whatsapp,
        telegram: target.telegram || source.telegram,
        instagram: target.instagram || source.instagram,
        facebook: target.facebook || source.facebook,
        billingAddress: target.billingAddress || source.billingAddress,
        companyName: target.companyName || source.companyName,
        avatarUrl: target.avatarUrl || source.avatarUrl,
        language: target.language || source.language,
        birthDate: target.birthDate || source.birthDate,
        followUpAt: target.followUpAt || source.followUpAt,
        followUpNote: target.followUpNote || source.followUpNote,
        tags: mergedTags,
        notes: mergedNotes,
      },
    });

    await tx.clientActivity.create({
      data: {
        clientId: targetClientId,
        type: "NOTE",
        content: `Обʼєднано дубль «${source.name}» → «${target.name}» (перенесено зйомок: ${shootsRes.count})`,
      },
    });

    await tx.client.delete({ where: { id: sourceClientId } });

    return { movedShoots: shootsRes.count };
  });

  await pushClientToGoogleSheets(targetClientId).catch(() => {});

  revalidatePath("/clients");
  revalidatePath(`/clients/${targetClientId}`);
  revalidatePath("/shoots");
  revalidatePath("/leads");
  revalidatePath("/offers");
  revalidatePath("/albums");
  revalidatePath("/");

  return { ok: true, data: { targetClientId, movedShoots } };
}

export async function createClientActivityAction(input: {
  clientId?: string;
  leadId?: string;
  type?: "NOTE" | "CALL" | "MESSAGE" | "STATUS_CHANGE" | "IMPORT";
  content: string;
}): Promise<ActionResult<{ id: string; createdAt: string }>> {
  const session = await requireAdminSession();

  const parsed = clientActivityInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  if (!parsed.data.clientId && !parsed.data.leadId) {
    return { ok: false, error: "Потрібен клієнт або лід" };
  }

  if (parsed.data.clientId) {
    const owned = await db.client.findFirst({
      where: { id: parsed.data.clientId, studioId: session.studioId },
      select: { id: true },
    });
    if (!owned) return { ok: false, error: "Клієнта не знайдено" };
  }
  if (parsed.data.leadId) {
    const owned = await db.lead.findFirst({
      where: { id: parsed.data.leadId, studioId: session.studioId },
      select: { id: true },
    });
    if (!owned) return { ok: false, error: "Лід не знайдено" };
  }

  const created = await db.clientActivity.create({
    data: {
      clientId: parsed.data.clientId,
      leadId: parsed.data.leadId,
      type: parsed.data.type,
      content: parsed.data.content,
    },
    select: { id: true, createdAt: true },
  });

  if (parsed.data.clientId) {
    revalidatePath(`/clients/${parsed.data.clientId}`);
    revalidatePath("/clients");
  }
  if (parsed.data.leadId) {
    revalidatePath("/leads");
  }
  return {
    ok: true,
    data: { id: created.id, createdAt: created.createdAt.toISOString() },
  };
}

export async function deleteClientActivityAction(
  id: string,
  clientId?: string
): Promise<ActionResult> {
  const session = await requireAdminSession();

  const activity = await db.clientActivity.findUnique({
    where: { id },
    include: {
      client: { select: { studioId: true } },
      lead: { select: { studioId: true } },
    },
  });
  if (
    !activity ||
    (activity.client && activity.client.studioId !== session.studioId) ||
    (activity.lead && activity.lead.studioId !== session.studioId)
  ) {
    return { ok: false, error: "Нотатку не знайдено" };
  }

  await db.clientActivity.delete({ where: { id } });

  if (clientId) {
    revalidatePath(`/clients/${clientId}`);
  }
  revalidatePath("/clients");
  revalidatePath("/leads");
  return { ok: true };
}

export async function quickSetClientFollowUpAction(input: {
  clientId: string;
  followUpAt: string | null;
  followUpNote?: string | null;
}): Promise<ActionResult<{ followUpAt: string | null; followUpNote: string | null }>> {
  const session = await requireAdminSession();
  const tz = await getStudioTimezone(session.studioId);

  const client = await db.client.findFirst({
    where: { id: input.clientId, studioId: session.studioId },
    select: { id: true },
  });
  if (!client) {
    return { ok: false, error: "Клієнта не знайдено" };
  }

  let parsedDate: Date | null = null;
  if (input.followUpAt && input.followUpAt.trim()) {
    const reparsed = reparseFormDate(input.followUpAt.trim(), tz);
    parsedDate = reparsed ? parseStudioDateInput(reparsed) : null;
    if (!parsedDate) {
      return { ok: false, error: "Некоректна дата нагадування" };
    }
  }
  const cleanNote = input.followUpNote?.trim() || null;

  await db.$transaction(async (tx) => {
    await tx.client.update({
      where: { id: input.clientId },
      data: {
        followUpAt: parsedDate,
        followUpNote: parsedDate ? cleanNote : null,
        syncUpdatedAt: new Date(),
      },
    });
    await tx.clientActivity.create({
      data: {
        clientId: input.clientId,
        type: "NOTE",
        content: parsedDate
          ? `Follow-up заплановано на ${input.followUpAt}${cleanNote ? `: ${cleanNote}` : ""}`
          : "Follow-up скасовано",
      },
    });
  });

  revalidatePath("/clients");
  revalidatePath(`/clients/${input.clientId}`);
  revalidatePath("/");
  return {
    ok: true,
    data: {
      followUpAt: parsedDate ? parsedDate.toISOString() : null,
      followUpNote: parsedDate ? cleanNote : null,
    },
  };
}

export async function toggleClientPortfolioConsentAction(
  clientId: string,
  consent: boolean
): Promise<ActionResult<{ portfolioConsent: boolean; portfolioConsentAt: string }>> {
  const session = await requireAdminSession();

  const existing = await db.client.findFirst({
    where: { id: clientId, studioId: session.studioId },
    select: { id: true },
  });
  if (!existing) {
    return { ok: false, error: "Клієнта не знайдено" };
  }

  const now = new Date();
  await db.$transaction(async (tx) => {
    await tx.client.update({
      where: { id: clientId },
      data: {
        portfolioConsent: consent,
        portfolioConsentAt: now,
        syncUpdatedAt: now,
      },
    });
    await tx.clientActivity.create({
      data: {
        clientId,
        type: "NOTE",
        content: consent
          ? "DSGVO / KUG §22: згоду на публікацію кадрів у портфоліо надано"
          : "DSGVO / KUG §22: згоду на публікацію кадрів у портфоліо відкликано / знято",
      },
    });
  });

  revalidatePath("/clients");
  revalidatePath(`/clients/${clientId}`);
  return {
    ok: true,
    data: {
      portfolioConsent: consent,
      portfolioConsentAt: now.toISOString(),
    },
  };
}
