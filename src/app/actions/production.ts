"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import {
  gearPresetInputSchema,
  shootGearItemInputSchema,
  shootReferenceInputSchema,
  type ActionResult,
} from "@/lib/validations";

export async function createGearPresetAction(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  await requireAdminSession();

  const parsed = gearPresetInputSchema.safeParse({
    name: formData.get("name")?.toString() ?? "",
    itemsText: formData.get("itemsText")?.toString() ?? "",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  const created = await db.gearPreset.create({
    data: {
      name: parsed.data.name,
      items: parsed.data.itemsText,
    },
    select: { id: true },
  });

  revalidatePath("/shoots");
  return { ok: true, data: created };
}

export async function deleteGearPresetAction(id: string): Promise<ActionResult> {
  await requireAdminSession();
  await db.gearPreset.delete({ where: { id } });
  revalidatePath("/shoots");
  return { ok: true };
}

export async function applyGearPresetAction(
  shootId: string,
  presetId: string
): Promise<ActionResult> {
  await requireAdminSession();

  const preset = await db.gearPreset.findUnique({
    where: { id: presetId },
    select: { items: true },
  });
  if (!preset || preset.items.length === 0) {
    return { ok: false, error: "Пресет не знайдено або він порожній" };
  }

  await db.shootGearItem.createMany({
    data: preset.items.map((name) => ({
      shootId,
      name,
      isChecked: false,
    })),
  });

  revalidatePath(`/shoots/${shootId}`);
  return { ok: true };
}

export async function addGearItemAction(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  await requireAdminSession();

  const parsed = shootGearItemInputSchema.safeParse({
    shootId: formData.get("shootId")?.toString() ?? "",
    name: formData.get("name")?.toString() ?? "",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  const created = await db.shootGearItem.create({
    data: {
      shootId: parsed.data.shootId,
      name: parsed.data.name,
    },
    select: { id: true },
  });

  revalidatePath(`/shoots/${parsed.data.shootId}`);
  return { ok: true, data: created };
}

export async function toggleGearItemAction(
  itemId: string,
  isChecked: boolean,
  shootId: string
): Promise<ActionResult> {
  await requireAdminSession();

  await db.shootGearItem.update({
    where: { id: itemId },
    data: { isChecked },
  });

  revalidatePath(`/shoots/${shootId}`);
  return { ok: true };
}

export async function deleteGearItemAction(
  itemId: string,
  shootId: string
): Promise<ActionResult> {
  await requireAdminSession();

  await db.shootGearItem.delete({ where: { id: itemId } });

  revalidatePath(`/shoots/${shootId}`);
  return { ok: true };
}

export async function addShootReferenceAction(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  await requireAdminSession();

  const parsed = shootReferenceInputSchema.safeParse({
    shootId: formData.get("shootId")?.toString() ?? "",
    imageUrl: formData.get("imageUrl")?.toString() ?? "",
    category: formData.get("category")?.toString(),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  const created = await db.shootReference.create({
    data: {
      shootId: parsed.data.shootId,
      imageUrl: parsed.data.imageUrl,
      category: parsed.data.category,
    },
    select: { id: true },
  });

  revalidatePath(`/shoots/${parsed.data.shootId}`);
  return { ok: true, data: created };
}

export async function toggleShootReferenceShotAction(
  referenceId: string,
  isShot: boolean,
  shootId: string
): Promise<ActionResult> {
  await requireAdminSession();

  await db.shootReference.update({
    where: { id: referenceId },
    data: { isShot },
  });

  revalidatePath(`/shoots/${shootId}`);
  return { ok: true };
}

export async function deleteShootReferenceAction(
  referenceId: string,
  shootId: string
): Promise<ActionResult> {
  await requireAdminSession();

  await db.shootReference.delete({ where: { id: referenceId } });

  revalidatePath(`/shoots/${shootId}`);
  return { ok: true };
}
