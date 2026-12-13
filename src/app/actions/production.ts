"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import {
  gearItemInputSchema,
  gearPresetInputSchema,
  shootGearItemInputSchema,
  shootReferenceInputSchema,
  type ActionResult,
} from "@/lib/validations";

export async function createGearPresetAction(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdminSession();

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
      studioId: session.studioId,
      name: parsed.data.name,
      items: parsed.data.itemsText,
    },
    select: { id: true },
  });

  revalidatePath("/shoots");
  revalidatePath("/gear");
  return { ok: true, data: created };
}

export async function deleteGearPresetAction(id: string): Promise<ActionResult> {
  const session = await requireAdminSession();
  await db.gearPreset.deleteMany({ where: { id, studioId: session.studioId } });
  revalidatePath("/shoots");
  revalidatePath("/gear");
  return { ok: true };
}

export async function createGearItemAction(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdminSession();

  const parsed = gearItemInputSchema.safeParse({
    name: formData.get("name")?.toString() ?? "",
    category: formData.get("category")?.toString() || "Інше",
    serialNumber: formData.get("serialNumber")?.toString(),
    purchasePrice: formData.get("purchasePrice")?.toString(),
    currency: formData.get("currency")?.toString() || "EUR",
    notes: formData.get("notes")?.toString(),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  const created = await db.gearItem.create({
    data: { studioId: session.studioId, ...parsed.data },
    select: { id: true },
  });

  revalidatePath("/gear");
  return { ok: true, data: created };
}

export async function updateGearItemAction(
  id: string,
  formData: FormData
): Promise<ActionResult> {
  const session = await requireAdminSession();

  const parsed = gearItemInputSchema.safeParse({
    name: formData.get("name")?.toString() ?? "",
    category: formData.get("category")?.toString() || "Інше",
    serialNumber: formData.get("serialNumber")?.toString(),
    purchasePrice: formData.get("purchasePrice")?.toString(),
    currency: formData.get("currency")?.toString() || "EUR",
    notes: formData.get("notes")?.toString(),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  await db.gearItem.updateMany({
    where: { id, studioId: session.studioId },
    data: parsed.data,
  });

  revalidatePath("/gear");
  return { ok: true };
}

export async function deleteInventoryGearItemAction(
  id: string
): Promise<ActionResult> {
  const session = await requireAdminSession();
  await db.gearItem.deleteMany({ where: { id, studioId: session.studioId } });
  revalidatePath("/gear");
  return { ok: true };
}

export async function applyGearPresetAction(
  shootId: string,
  presetId: string
): Promise<ActionResult> {
  const session = await requireAdminSession();

  const [shoot, preset] = await Promise.all([
    db.shoot.findFirst({
      where: { id: shootId, studioId: session.studioId },
      select: { id: true },
    }),
    db.gearPreset.findFirst({
      where: { id: presetId, studioId: session.studioId },
      select: { items: true },
    }),
  ]);
  if (!shoot || !preset || preset.items.length === 0) {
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
  const session = await requireAdminSession();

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

  const ownedShoot = await db.shoot.findFirst({
    where: { id: parsed.data.shootId, studioId: session.studioId },
    select: { id: true },
  });
  if (!ownedShoot) return { ok: false, error: "Зйомку не знайдено" };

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
  const session = await requireAdminSession();

  await db.shootGearItem.updateMany({
    where: { id: itemId, shoot: { studioId: session.studioId } },
    data: { isChecked },
  });

  revalidatePath(`/shoots/${shootId}`);
  return { ok: true };
}

export async function deleteGearItemAction(
  itemId: string,
  shootId: string
): Promise<ActionResult> {
  const session = await requireAdminSession();

  await db.shootGearItem.deleteMany({
    where: { id: itemId, shoot: { studioId: session.studioId } },
  });

  revalidatePath(`/shoots/${shootId}`);
  return { ok: true };
}

export async function addShootReferenceAction(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdminSession();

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

  const ownedShoot = await db.shoot.findFirst({
    where: { id: parsed.data.shootId, studioId: session.studioId },
    select: { id: true },
  });
  if (!ownedShoot) return { ok: false, error: "Зйомку не знайдено" };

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
  const session = await requireAdminSession();

  await db.shootReference.updateMany({
    where: { id: referenceId, shoot: { studioId: session.studioId } },
    data: { isShot },
  });

  revalidatePath(`/shoots/${shootId}`);
  return { ok: true };
}

export async function deleteShootReferenceAction(
  referenceId: string,
  shootId: string
): Promise<ActionResult> {
  const session = await requireAdminSession();

  await db.shootReference.deleteMany({
    where: { id: referenceId, shoot: { studioId: session.studioId } },
  });

  revalidatePath(`/shoots/${shootId}`);
  return { ok: true };
}
