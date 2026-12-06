"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import { clientInputSchema, type ActionResult } from "@/lib/validations";

function extractFieldData(formData: FormData) {
  return {
    type: formData.get("type") ?? "INDIVIDUAL",
    name: formData.get("name") ?? "",
    companyName: formData.get("companyName")?.toString(),
    billingAddress: formData.get("billingAddress")?.toString(),
    email: formData.get("email")?.toString(),
    phone: formData.get("phone")?.toString(),
    telegram: formData.get("telegram")?.toString(),
    instagram: formData.get("instagram")?.toString(),
    notes: formData.get("notes")?.toString(),
  };
}

export async function createClientAction(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  await requireAdminSession();

  const parsed = clientInputSchema.safeParse(extractFieldData(formData));
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  const created = await db.client.create({
    data: parsed.data,
    select: { id: true },
  });

  revalidatePath("/clients");
  revalidatePath("/leads");
  revalidatePath("/shoots");
  return { ok: true, data: created };
}

export async function updateClientAction(
  id: string,
  formData: FormData
): Promise<ActionResult> {
  await requireAdminSession();

  const parsed = clientInputSchema.safeParse(extractFieldData(formData));
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  await db.client.update({
    where: { id },
    data: parsed.data,
  });

  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  revalidatePath("/leads");
  revalidatePath("/shoots");
  return { ok: true };
}

export async function deleteClientAction(id: string): Promise<ActionResult> {
  await requireAdminSession();

  const shootsCount = await db.shoot.count({ where: { clientId: id } });
  if (shootsCount > 0) {
    return {
      ok: false,
      error:
        "Неможливо видалити клієнта, поки в нього є зйомки. Спочатку видаліть зйомки цього клієнта.",
    };
  }

  await db.client.delete({ where: { id } });

  revalidatePath("/clients");
  revalidatePath("/leads");
  return { ok: true };
}
