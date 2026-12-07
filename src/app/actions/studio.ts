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
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  await db.studioSettings.upsert({
    where: { id: "default" },
    create: { id: "default", ...parsed.data },
    update: parsed.data,
  });

  revalidatePath("/finances");
  revalidatePath("/shoots");
  return { ok: true };
}
