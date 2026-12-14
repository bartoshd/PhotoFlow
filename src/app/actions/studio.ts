"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import { setRuntimeStudioTimezone } from "@/lib/timezone";
import { studioSettingsSchema, type ActionResult } from "@/lib/validations";

export async function updateStudioSettingsAction(
  formData: FormData
): Promise<ActionResult> {
  const session = await requireAdminSession();

  const parsed = studioSettingsSchema.safeParse({
    businessName: formData.get("businessName")?.toString() ?? "",
    ownerName: formData.get("ownerName")?.toString(),
    address: formData.get("address")?.toString(),
    taxId: formData.get("taxId")?.toString(),
    iban: formData.get("iban")?.toString(),
    bic: formData.get("bic")?.toString(),
    invoiceLocale:
      formData.get("invoiceLocale")?.toString() === "uk" ? "uk" : "de",
    bankName: formData.get("bankName")?.toString(),
    mfo: formData.get("mfo")?.toString(),
    fopGroupNote: formData.get("fopGroupNote")?.toString(),
    fopGroup: formData.get("fopGroup")?.toString() || "NONE",
    fopIncludeEsv:
      formData.get("fopIncludeEsv") === "on" ||
      formData.get("fopIncludeEsv") === "true",
    paymentUrl: formData.get("paymentUrl")?.toString(),
    email: formData.get("email")?.toString(),
    phone: formData.get("phone")?.toString(),
    isKleinunternehmer:
      formData.get("isKleinunternehmer") === "on" ||
      formData.get("isKleinunternehmer") === "true",
    nextInvoiceNumber: formData.get("nextInvoiceNumber")?.toString() ?? "1",
    webhookSecret: formData.get("webhookSecret")?.toString(),
    digestEnabled:
      formData.get("digestEnabled") === "on" ||
      formData.get("digestEnabled") === "true",
    digestTime: formData.get("digestTime")?.toString() || "08:00",
    digestTimezone: formData.get("digestTimezone")?.toString() || "Europe/Berlin",
    shootReminderEnabled:
      formData.get("shootReminderEnabled") === "on" ||
      formData.get("shootReminderEnabled") === "true",
    shootReminderHoursBefore:
      formData.get("shootReminderHoursBefore")?.toString() ?? "24",
    quietHoursEnabled:
      formData.get("quietHoursEnabled") === "on" ||
      formData.get("quietHoursEnabled") === "true",
    quietHoursStart: formData.get("quietHoursStart")?.toString() || "21:30",
    quietHoursEnd: formData.get("quietHoursEnd")?.toString() || "08:00",
    eveningReminderStart:
      formData.get("eveningReminderStart")?.toString() || "18:00",
    deliveryReminderEnabled:
      formData.get("deliveryReminderEnabled") === "on" ||
      formData.get("deliveryReminderEnabled") === "true",
    deliveryReminderDaysBefore:
      formData.get("deliveryReminderDaysBefore")?.toString() ?? "2",
    crewReminderDaysBefore:
      formData.get("crewReminderDaysBefore")?.toString() ?? "3",
    birthdayReminderEnabled:
      formData.get("birthdayReminderEnabled") === "on" ||
      formData.get("birthdayReminderEnabled") === "true",
    birthdayReminderDaysBefore:
      formData.get("birthdayReminderDaysBefore")?.toString() ?? "1",
    logoUrl: formData.get("logoUrl")?.toString(),
    brandColor: formData.get("brandColor")?.toString() || "#18181b",
    monthlyGoal: formData.get("monthlyGoal")?.toString(),
    monthlyGoalCurrency: formData.get("monthlyGoalCurrency")?.toString() || "EUR",
    telegramChatId: formData.get("telegramChatId")?.toString(),
    telegramThreadId: formData.get("telegramThreadId")?.toString(),
    publicCardEnabled:
      formData.get("publicCardEnabled") === "on" ||
      formData.get("publicCardEnabled") === "true",
    showPublicAvailability:
      formData.get("showPublicAvailability") === "on" ||
      formData.get("showPublicAvailability") === "true",
    publicLeadDaysBuffer:
      formData.get("publicLeadDaysBuffer")?.toString() ?? "2",
    publicBioUk: formData.get("publicBioUk")?.toString(),
    publicBioDe: formData.get("publicBioDe")?.toString(),
    publicBioEn: formData.get("publicBioEn")?.toString(),
    publicInstagram: formData.get("publicInstagram")?.toString(),
    publicTelegram: formData.get("publicTelegram")?.toString(),
    publicWhatsapp: formData.get("publicWhatsapp")?.toString(),
    publicWebsite: formData.get("publicWebsite")?.toString(),
    publicLinksJson: formData.get("publicLinksJson")?.toString(),
    impressumText: formData.get("impressumText")?.toString(),
    privacyPolicyUrl: formData.get("privacyPolicyUrl")?.toString(),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  const existing = await db.studioSettings.findUnique({
    where: { studioId: session.studioId },
    select: { digestTime: true, digestTimezone: true },
  });

  const scheduleChanged =
    !existing ||
    existing.digestTime !== parsed.data.digestTime ||
    existing.digestTimezone !== parsed.data.digestTimezone;

  const { telegramThreadId, ...rest } = parsed.data;
  const payload = {
    ...rest,
    telegramThreadId: telegramThreadId ?? null,
  };

  await db.studioSettings.upsert({
    where: { studioId: session.studioId },
    create: { studioId: session.studioId, ...payload },
    update: {
      ...payload,
      ...(scheduleChanged ? { lastDigestDate: null } : {}),
    },
  });

  await db.studio.update({
    where: { id: session.studioId },
    data: { name: parsed.data.businessName },
  }).catch(() => null);

  setRuntimeStudioTimezone(parsed.data.digestTimezone);

  revalidatePath("/settings");
  revalidatePath("/finances");
  revalidatePath("/shoots");
  revalidatePath("/leads");
  revalidatePath("/clients");
  revalidatePath("/offers");
  revalidatePath("/albums");
  revalidatePath("/");
  return { ok: true };
}
