"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  constantTimeEqualText,
  createGalleryUnlockToken,
  getGalleryUnlockCookieName,
  hasGalleryAccess,
} from "@/lib/gallery-access";
import { listPublicDriveFolderImages } from "@/lib/google-drive";
import { deleteR2Objects } from "@/lib/r2";
import { requireAdminSession } from "@/lib/server-auth";
import { notifyProofingSubmitted } from "@/lib/telegram";
import {
  gallerySettingsSchema,
  proofingFeedbackSchema,
  proofingImageInputSchema,
  type ActionResult,
} from "@/lib/validations";

const batchSchema = z.object({
  shootId: z.string().trim().min(1),
  items: z.array(proofingImageInputSchema.omit({ shootId: true })).min(1).max(60),
});

export async function addProofingImagesAction(
  shootId: string,
  items: {
    filename: string;
    previewUrl: string;
    downloadUrl?: string;
    storageKey?: string;
    sortOrder?: number;
  }[]
): Promise<ActionResult<{ count: number }>> {
  const session = await requireAdminSession();

  const parsed = batchSchema.safeParse({ shootId, items });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації прев’ю",
    };
  }

  const ownedShoot = await db.shoot.findFirst({
    where: { id: parsed.data.shootId, studioId: session.studioId },
    select: { id: true },
  });
  if (!ownedShoot) {
    return { ok: false, error: "Зйомку не знайдено" };
  }

  const existingMax = await db.proofingImage.aggregate({
    where: { shootId: parsed.data.shootId },
    _max: { sortOrder: true },
  });
  const baseOrder = (existingMax._max.sortOrder ?? 0) + 1;

  const created = await db.proofingImage.createMany({
    data: parsed.data.items.map((item, idx) => ({
      shootId: parsed.data.shootId,
      filename: item.filename,
      previewUrl: item.previewUrl,
      downloadUrl: item.downloadUrl ?? null,
      storageKey: item.storageKey ?? null,
      sortOrder: item.sortOrder ?? baseOrder + idx,
    })),
  });

  revalidatePath(`/shoots/${shootId}`);
  return { ok: true, data: { count: created.count } };
}

export async function importGoogleDriveProofingAction(
  shootId: string,
  folderUrl: string
): Promise<ActionResult<{ added: number; totalFound: number }>> {
  const session = await requireAdminSession();

  const ownedShoot = await db.shoot.findFirst({
    where: { id: shootId, studioId: session.studioId },
    select: { id: true },
  });
  if (!ownedShoot) {
    return { ok: false, error: "Зйомку не знайдено" };
  }

  const trimmed = folderUrl.trim();
  if (!trimmed) {
    return { ok: false, error: "Вставте посилання на папку Google Drive" };
  }

  try {
    const driveFiles = await listPublicDriveFolderImages(trimmed);
    const existing = await db.proofingImage.findMany({
      where: { shootId },
      select: { filename: true, downloadUrl: true, sortOrder: true },
    });

    const existingKeys = new Set(
      existing.map((e) => e.downloadUrl || e.filename.toLowerCase())
    );
    let nextOrder =
      existing.reduce((max, e) => Math.max(max, e.sortOrder), 0) + 1;

    const toCreate = driveFiles
      .filter(
        (f) =>
          !existingKeys.has(f.downloadUrl) &&
          !existingKeys.has(f.filename.toLowerCase())
      )
      .map((f) => ({
        shootId,
        filename: f.filename,
        previewUrl: f.previewUrl,
        downloadUrl: f.downloadUrl,
        sortOrder: nextOrder++,
      }));

    if (toCreate.length > 0) {
      await db.proofingImage.createMany({ data: toCreate });
    }

    const updatedShoot = await db.shoot.update({
      where: { id: shootId },
      data: { galleryDriveUrl: trimmed },
      select: { clientToken: true },
    });

    revalidatePath(`/shoots/${shootId}`);
    revalidatePath(`/s/client/${updatedShoot.clientToken}`);
    revalidatePath(`/s/gallery/${updatedShoot.clientToken}`);
    return {
      ok: true,
      data: { added: toCreate.length, totalFound: driveFiles.length },
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Не вдалося імпортувати фото з Google Drive",
    };
  }
}

export async function updateShootGallerySettingsAction(
  shootId: string,
  input: {
    allowGalleryDownload: boolean;
    allowDeleteTag?: boolean;
    galleryDriveUrl?: string;
    galleryArchiveUrl?: string;
    galleryPassword?: string;
  }
): Promise<ActionResult> {
  const session = await requireAdminSession();

  const parsed = gallerySettingsSchema.safeParse({ shootId, ...input });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Некоректні налаштування галереї",
    };
  }

  const ownedShoot = await db.shoot.findFirst({
    where: { id: parsed.data.shootId, studioId: session.studioId },
    select: { id: true },
  });
  if (!ownedShoot) {
    return { ok: false, error: "Зйомку не знайдено" };
  }

  const updated = await db.shoot.update({
    where: { id: parsed.data.shootId },
    data: {
      allowGalleryDownload: parsed.data.allowGalleryDownload,
      allowDeleteTag: parsed.data.allowDeleteTag,
      galleryDriveUrl: parsed.data.galleryDriveUrl,
      galleryArchiveUrl: parsed.data.galleryArchiveUrl,
      galleryPassword: parsed.data.galleryPassword,
    },
    select: { clientToken: true },
  });

  revalidatePath(`/shoots/${shootId}`);
  revalidatePath(`/s/client/${updated.clientToken}`);
  revalidatePath(`/s/gallery/${updated.clientToken}`);
  return { ok: true };
}

export async function unlockGalleryAction(
  clientToken: string,
  passwordInput: string
): Promise<ActionResult> {
  const trimmedToken = clientToken.trim();
  const trimmedPassword = passwordInput.trim();
  if (!trimmedToken || !trimmedPassword) {
    return { ok: false, error: "Введіть пароль до галереї" };
  }

  const shoot = await db.shoot.findUnique({
    where: { clientToken: trimmedToken },
    select: { id: true, galleryPassword: true },
  });
  if (!shoot) {
    return { ok: false, error: "Галерею не знайдено" };
  }

  const expected = shoot.galleryPassword?.trim();
  if (expected && !constantTimeEqualText(trimmedPassword, expected)) {
    return { ok: false, error: "Невірний пароль. Спробуйте ще раз." };
  }

  if (expected) {
    const tokenVal = await createGalleryUnlockToken(trimmedToken, expected);
    const cookieStore = await cookies();
    cookieStore.set(getGalleryUnlockCookieName(trimmedToken), tokenVal, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
  }

  revalidatePath(`/s/gallery/${trimmedToken}`);
  revalidatePath(`/s/client/${trimmedToken}`);
  return { ok: true };
}

export async function deleteProofingImageAction(
  imageId: string,
  shootId: string
): Promise<ActionResult> {
  const session = await requireAdminSession();

  const existing = await db.proofingImage.findFirst({
    where: { id: imageId, shoot: { studioId: session.studioId } },
    select: { storageKey: true },
  });
  if (!existing) {
    return { ok: false, error: "Кадр не знайдено" };
  }

  await db.proofingImage.delete({ where: { id: imageId } });

  if (existing?.storageKey) {
    await deleteR2Objects([existing.storageKey]);
  }

  revalidatePath(`/shoots/${shootId}`);
  return { ok: true };
}

export async function saveProofingFeedbackAction(input: {
  clientToken: string;
  imageId: string;
  isFavorite: boolean;
  tags?: ("RETOUCH" | "PRINT" | "PHOTOBOOK" | "DELETE")[];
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
      comment: true,
      shoot: {
        select: {
          clientToken: true,
          title: true,
          studioId: true,
          allowDeleteTag: true,
          galleryPassword: true,
        },
      },
    },
  });

  if (!image || image.shoot.clientToken !== parsed.data.clientToken) {
    return { ok: false, error: "Доступ заборонено" };
  }

  const unlocked = await hasGalleryAccess(
    image.shoot.clientToken,
    image.shoot.galleryPassword,
    image.shoot.studioId
  );
  if (!unlocked) {
    return { ok: false, error: "Введіть пароль до галереї" };
  }

  const sanitizedTags = parsed.data.tags
    ? image.shoot.allowDeleteTag
      ? parsed.data.tags
      : parsed.data.tags.filter((t) => t !== "DELETE")
    : undefined;

  await db.proofingImage.update({
    where: { id: image.id },
    data: {
      isFavorite: parsed.data.isFavorite,
      ...(sanitizedTags ? { tags: sanitizedTags } : {}),
      comment: parsed.data.comment,
    },
  });

  revalidatePath(`/s/client/${parsed.data.clientToken}`);
  revalidatePath(`/s/gallery/${parsed.data.clientToken}`);
  revalidatePath(`/shoots/${image.shootId}`);
  return { ok: true };
}

export async function submitProofingSelectionAction(
  clientToken: string
): Promise<ActionResult> {
  const shoot = await db.shoot.findUnique({
    where: { clientToken },
    select: {
      id: true,
      studioId: true,
      title: true,
      status: true,
      galleryPassword: true,
      client: { select: { id: true, name: true } },
      proofingImages: {
        select: { isFavorite: true, tags: true, comment: true },
      },
    },
  });

  if (!shoot) {
    return { ok: false, error: "Галерею не знайдено" };
  }

  const unlocked = await hasGalleryAccess(
    clientToken,
    shoot.galleryPassword,
    shoot.studioId
  );
  if (!unlocked) {
    return { ok: false, error: "Введіть пароль до галереї" };
  }

  const totalImages = shoot.proofingImages.length;
  const favoritesCount = shoot.proofingImages.filter((i) => i.isFavorite).length;
  const retouchCount = shoot.proofingImages.filter((i) =>
    i.tags.includes("RETOUCH")
  ).length;
  const printCount = shoot.proofingImages.filter((i) =>
    i.tags.includes("PRINT")
  ).length;
  const photobookCount = shoot.proofingImages.filter((i) =>
    i.tags.includes("PHOTOBOOK")
  ).length;
  const deleteCount = shoot.proofingImages.filter((i) =>
    i.tags.includes("DELETE")
  ).length;
  const commentsCount = shoot.proofingImages.filter((i) =>
    Boolean(i.comment?.trim())
  ).length;

  await db.shoot.update({
    where: { id: shoot.id },
    data: {
      gallerySelectionSubmittedAt: new Date(),
      ...(shoot.status === "PLANNED" ||
      shoot.status === "SHOT" ||
      shoot.status === "SELECTING"
        ? { status: "EDITING" }
        : {}),
    },
  });

  await db.clientActivity.create({
    data: {
      clientId: shoot.client.id,
      type: "STATUS_CHANGE",
      content: `Клієнт підтвердив відбір у галереї «${shoot.title}» (❤️ ${favoritesCount}, Ретуш ${retouchCount}, Друк ${printCount}, Фотокнига ${photobookCount}, Видалити ${deleteCount}, Коментарі ${commentsCount})`,
    },
  });

  await notifyProofingSubmitted({
    studioId: shoot.studioId,
    shootId: shoot.id,
    shootTitle: shoot.title,
    clientName: shoot.client.name,
    totalImages,
    favoritesCount,
    retouchCount,
    printCount,
    photobookCount,
    deleteCount,
    commentsCount,
  });

  revalidatePath(`/s/client/${clientToken}`);
  revalidatePath(`/s/gallery/${clientToken}`);
  revalidatePath(`/shoots/${shoot.id}`);
  revalidatePath("/shoots");
  return { ok: true };
}
