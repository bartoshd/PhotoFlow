"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import { notifyProofingUpdated } from "@/lib/telegram";
import {
  proofingFeedbackSchema,
  proofingImageInputSchema,
  type ActionResult,
} from "@/lib/validations";

const batchSchema = z.object({
  shootId: z.string().trim().min(1),
  items: z.array(proofingImageInputSchema.omit({ shootId: true })).min(1).max(30),
});

export async function addProofingImagesAction(
  shootId: string,
  items: { filename: string; previewUrl: string }[]
): Promise<ActionResult<{ count: number }>> {
  await requireAdminSession();

  const parsed = batchSchema.safeParse({ shootId, items });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації прев’ю",
    };
  }

  const created = await db.proofingImage.createMany({
    data: parsed.data.items.map((item) => ({
      shootId: parsed.data.shootId,
      filename: item.filename,
      previewUrl: item.previewUrl,
    })),
  });

  revalidatePath(`/shoots/${shootId}`);
  return { ok: true, data: { count: created.count } };
}

export async function deleteProofingImageAction(
  imageId: string,
  shootId: string
): Promise<ActionResult> {
  await requireAdminSession();

  await db.proofingImage.delete({ where: { id: imageId } });

  revalidatePath(`/shoots/${shootId}`);
  return { ok: true };
}

export async function saveProofingFeedbackAction(input: {
  clientToken: string;
  imageId: string;
  isFavorite: boolean;
  comment?: string;
}): Promise<ActionResult> {
  const parsed = proofingFeedbackSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Некоректні дані відгуку" };
  }

  const image = await db.proofingImage.findUnique({
    where: { id: parsed.data.imageId },
    select: {
      id: true,
      shootId: true,
      filename: true,
      shoot: { select: { clientToken: true, title: true } },
    },
  });

  if (!image || image.shoot.clientToken !== parsed.data.clientToken) {
    return { ok: false, error: "Доступ заборонено" };
  }

  await db.proofingImage.update({
    where: { id: image.id },
    data: {
      isFavorite: parsed.data.isFavorite,
      comment: parsed.data.comment,
    },
  });

  if (parsed.data.isFavorite || parsed.data.comment?.trim()) {
    const totalFavorites = await db.proofingImage.count({
      where: { shootId: image.shootId, isFavorite: true },
    });
    await notifyProofingUpdated({
      shootId: image.shootId,
      shootTitle: image.shoot.title,
      filename: image.filename,
      isFavorite: parsed.data.isFavorite,
      comment: parsed.data.comment,
      totalFavorites,
    });
  }

  revalidatePath(`/s/client/${parsed.data.clientToken}`);
  revalidatePath(`/shoots/${image.shootId}`);
  return { ok: true };
}
