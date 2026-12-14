import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import type { Currency } from "@prisma/client";
import { db } from "@/lib/db";
import { pushClientToGoogleSheets } from "@/lib/google-sheets";
import { getPublicUnavailableDates } from "@/lib/public-availability";
import { resolveClientAvatarUrl } from "@/lib/social-avatar";
import { computeSunEphemeris, resolveLocationCoords } from "@/lib/sun-weather";
import { notifyBriefSubmitted } from "@/lib/telegram";
import { getZonedYmd } from "@/lib/timezone";
import { publicBriefSchema } from "@/lib/validations";

function extractEstimatedBudget(raw?: string | null): {
  amount: number | null;
  currency: Currency;
} {
  if (!raw) return { amount: null, currency: "EUR" };
  const upper = raw.toUpperCase();
  const currency: Currency =
    upper.includes("UAH") || upper.includes("ГРН") || upper.includes("₴")
      ? "UAH"
      : upper.includes("USD") || upper.includes("$")
        ? "USD"
        : "EUR";
  const match = raw.replace(/\s+/g, "").match(/(\d+(?:[.,]\d+)?)/);
  if (!match) return { amount: null, currency };
  const val = Number.parseFloat(match[1].replace(",", "."));
  return {
    amount: Number.isFinite(val) && val > 0 ? val : null,
    currency,
  };
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = publicBriefSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation error" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const targetStudio = d.studioSlug?.trim()
    ? await db.studio.findUnique({
        where: { slug: d.studioSlug.trim().toLowerCase() },
        select: {
          id: true,
          status: true,
          settings: {
            select: {
              digestTimezone: true,
              address: true,
              publicLeadDaysBuffer: true,
            },
          },
        },
      })
    : await db.studio.findUnique({
        where: { id: "default" },
        select: {
          id: true,
          status: true,
          settings: {
            select: {
              digestTimezone: true,
              address: true,
              publicLeadDaysBuffer: true,
            },
          },
        },
      });

  if (!targetStudio || targetStudio.status === "SUSPENDED") {
    return NextResponse.json(
      { error: "Studio not found or inactive" },
      { status: 404 }
    );
  }
  const studioId = targetStudio.id;

  const normalizedIg = d.instagram
    ? d.instagram.replace(/^@/, "").trim()
    : null;
  const normalizedFb = d.facebook?.trim() || null;
  const normalizedTg = d.telegram
    ? d.telegram.startsWith("@")
      ? d.telegram.trim()
      : `@${d.telegram.trim()}`
    : null;

  const avatarUrl =
    normalizedIg || normalizedFb
      ? await resolveClientAvatarUrl({
          instagram: normalizedIg,
          facebook: normalizedFb,
        })
      : null;

  const langCode = d.language.toUpperCase();
  const budgetParsed = extractEstimatedBudget(d.budget);
  const studioTz = targetStudio.settings?.digestTimezone || "Europe/Berlin";

  let dateInsight: string | null = null;
  if (d.desiredDate) {
    const pad = (n: number) => String(n).padStart(2, "0");
    const ymdObj = getZonedYmd(d.desiredDate, studioTz);
    const desiredYmd = `${ymdObj.year}-${pad(ymdObj.month)}-${pad(ymdObj.day)}`;
    const unavailable = await getPublicUnavailableDates({
      studioId,
      timeZone: studioTz,
      leadDaysBuffer: 0,
    });
    const isBusy = unavailable.busyDates.includes(desiredYmd);
    const pt = resolveLocationCoords({
      locationAddress: d.location,
      studioAddress: targetStudio.settings?.address,
      timeZone: studioTz,
    });
    const sun = computeSunEphemeris(desiredYmd, pt, studioTz);
    const goldenStr =
      sun?.eveningGoldenStart && sun?.eveningGoldenEnd
        ? ` · ☀️ Золота година ${sun.eveningGoldenStart}–${sun.eveningGoldenEnd}`
        : "";
    dateInsight = `${isBusy ? "⚠️ Дата вже зайнята/заглушка" : "✅ Дата вільна"}${goldenStr}`;
  }

  const SLOT_LABELS_UK: Record<string, string> = {
    Flexible: "Гнучко / Будь-коли",
    GoldenHour: "Золота година ☀️",
    Morning: "Зранку",
    Afternoon: "Вдень",
    Evening: "Ввечері",
  };
  const slotUk = d.preferredSlot
    ? SLOT_LABELS_UK[d.preferredSlot] || d.preferredSlot
    : null;

  const summaryLines = [
    `Мова бріфу: ${langCode}`,
    d.shootType ? `Тип зйомки: ${d.shootType}` : null,
    slotUk ? `Бажаний час: ${slotUk}` : null,
    dateInsight ? `Перевірка календаря: ${dateInsight}` : null,
    d.location ? `Локація: ${d.location}` : null,
    d.budget ? `Бюджет: ${d.budget}` : null,
    normalizedFb ? `Facebook: ${normalizedFb}` : null,
    d.moodNotes ? `Ідея та побажання:\n${d.moodNotes}` : null,
    d.referencesText ? `Референси:\n${d.referencesText}` : null,
  ].filter(Boolean);

  const cert = d.certificateId
    ? await db.giftCertificate.findFirst({
        where: { id: d.certificateId, studioId },
      })
    : null;

  const leadTitle = cert
    ? `${cert.serviceLabel} (${cert.code}) — ${d.clientName}`
    : d.shootType
      ? `${d.shootType} — ${d.clientName}`
      : `Запит (бріф) — ${d.clientName}`;

  const result = await db.$transaction(async (tx) => {
    const existingClient = await tx.client.findFirst({
      where: {
        studioId,
        OR: [
          ...(d.email ? [{ email: { equals: d.email, mode: "insensitive" as const } }] : []),
          ...(d.phone ? [{ phone: d.phone }] : []),
          ...(normalizedIg
            ? [{ instagram: { equals: normalizedIg, mode: "insensitive" as const } }]
            : []),
          ...(normalizedFb
            ? [{ facebook: { equals: normalizedFb, mode: "insensitive" as const } }]
            : []),
          ...(normalizedTg
            ? [{ telegram: { equals: normalizedTg, mode: "insensitive" as const } }]
            : []),
          { name: { equals: d.clientName, mode: "insensitive" as const } },
        ],
      },
      select: { id: true, avatarUrl: true, language: true },
    });

    let clientId: string;
    if (existingClient) {
      clientId = existingClient.id;
      await tx.client.update({
        where: { id: clientId },
        data: {
          ...(d.email ? { email: d.email } : {}),
          ...(d.phone ? { phone: d.phone, whatsapp: d.phone } : {}),
          ...(normalizedIg ? { instagram: normalizedIg } : {}),
          ...(normalizedFb ? { facebook: normalizedFb } : {}),
          ...(normalizedTg ? { telegram: normalizedTg } : {}),
          ...(!existingClient.language ? { language: langCode } : {}),
          ...(!existingClient.avatarUrl && avatarUrl ? { avatarUrl } : {}),
        },
      });
    } else {
      const createdClient = await tx.client.create({
        data: {
          studioId,
          name: d.clientName,
          type: "INDIVIDUAL",
          email: d.email,
          phone: d.phone,
          whatsapp: d.phone,
          instagram: normalizedIg,
          facebook: normalizedFb,
          telegram: normalizedTg,
          language: langCode,
          avatarUrl,
        },
        select: { id: true },
      });
      clientId = createdClient.id;
    }

    const lead = await tx.lead.create({
      data: {
        studioId,
        title: leadTitle,
        clientId,
        status: cert ? "BOOKED" : "NEW",
        source: cert ? "Gift Certificate" : "Brief",
        estimatedPrice: cert ? cert.amount : budgetParsed.amount,
        currency: cert ? cert.currency : budgetParsed.currency,
        desiredDate: d.desiredDate,
        notes: summaryLines.join("\n\n") || null,
      },
      select: { id: true },
    });

    if (cert && !cert.redeemedShootId) {
      const startTime =
        d.desiredDate ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      const createdShoot = await tx.shoot.create({
        data: {
          studioId,
          title: `${cert.serviceLabel} — ${d.clientName}`,
          shootType: d.shootType ?? "Portrait",
          status: "PLANNED",
          clientId,
          leadId: lead.id,
          startTime,
          locationName: d.location ?? null,
          price: cert.amount,
          deposit: 0,
          isDepositPaid: cert.isPaid,
          isFullyPaid: cert.isPaid,
          currency: cert.currency,
          clientNotes: `Подарунковий сертифікат ${cert.code} (${cert.serviceLabel})`,
        },
        select: { id: true },
      });

      await tx.giftCertificate.update({
        where: { id: cert.id },
        data: {
          redeemedShootId: createdShoot.id,
          redeemedAt: new Date(),
        },
      });
    }

    await tx.shootBrief.create({
      data: {
        studioId,
        language: d.language,
        clientName: d.clientName,
        email: d.email,
        phone: d.phone,
        instagram: normalizedIg,
        facebook: normalizedFb,
        telegram: normalizedTg,
        shootType: d.shootType,
        desiredDate: d.desiredDate,
        preferredSlot: d.preferredSlot,
        location: d.location,
        budget: d.budget,
        moodNotes: d.moodNotes,
        referencesText: d.referencesText,
        clientId,
        leadId: lead.id,
      },
    });

    await tx.clientActivity.create({
      data: {
        clientId,
        leadId: lead.id,
        type: "STATUS_CHANGE",
        content: `Клієнт заповнив онлайн-бріф (${langCode})`,
      },
    });

    return { clientId, leadId: lead.id };
  });

  await pushClientToGoogleSheets(result.clientId);
  await notifyBriefSubmitted({
    studioId,
    clientName: d.clientName,
    language: d.language,
    shootType: d.shootType,
    desiredDate: d.desiredDate,
    preferredSlot: slotUk,
    dateInsight,
    location: d.location,
    budget: d.budget,
    facebook: normalizedFb,
  });

  revalidatePath("/leads");
  revalidatePath("/clients");
  revalidatePath("/shoots");
  revalidatePath("/finances");
  revalidatePath("/");

  return NextResponse.json({ ok: true, leadId: result.leadId });
}
