"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import { studioSettingsSchema, type ActionResult } from "@/lib/validations";

export async function updateStudioSettingsAction(
  formData: FormData
): Promise<ActionResult> {
  await requireAdminSession();

  const parsed = studioSettingsSchema.safeParse({
    businessName: formData.get("businessName")?.toString() ?? "",
    ownerName: formData.get("ownerName")?.toString(),
    address: formData.get("address")?.toString(),
    taxId: formData.get("taxId")?.toString(),
    iban: formData.get("iban")?.toString(),
    bic: formData.get("bic")?.toString(),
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
    logoUrl: formData.get("logoUrl")?.toString(),
    brandColor: formData.get("brandColor")?.toString() || "#18181b",
    monthlyGoal: formData.get("monthlyGoal")?.toString(),
    monthlyGoalCurrency: formData.get("monthlyGoalCurrency")?.toString() || "EUR",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  const existing = await db.studioSettings.findUnique({
    where: { id: "default" },
    select: { digestTime: true, digestTimezone: true },
  });

  const scheduleChanged =
    !existing ||
    existing.digestTime !== parsed.data.digestTime ||
    existing.digestTimezone !== parsed.data.digestTimezone;

  await db.studioSettings.upsert({
    where: { id: "default" },
    create: { id: "default", ...parsed.data },
    update: {
      ...parsed.data,
      ...(scheduleChanged ? { lastDigestDate: null } : {}),
    },
  });

  revalidatePath("/finances");
  revalidatePath("/shoots");
  revalidatePath("/offers");
  revalidatePath("/");
  return { ok: true };
}
