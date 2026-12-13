"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { listPublicDriveFolderImages } from "@/lib/google-drive";
import { deleteR2Objects } from "@/lib/r2";
import { requireAdminSession } from "@/lib/server-auth";
import { getStudioTimezone } from "@/lib/studio-timezone";
import { notifyAlbumStudentConfirmed } from "@/lib/telegram";
import {
  albumChoiceInputSchema,
  albumPhotoInputSchema,
  albumProjectInputSchema,
  albumStudentConfirmSchema,
  albumStudentInputSchema,
  type ActionResult,
} from "@/lib/validations";

function generateUniquePin(usedPins: Set<string>): string {
  for (let i = 0; i < 40; i++) {
    const pin = String(Math.floor(1000 + Math.random() * 9000));
    if (!usedPins.has(pin)) {
      usedPins.add(pin);
      return pin;
    }
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

export async function createAlbumProjectAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await requireAdminSession();
    await getStudioTimezone(session.studioId);
    const parsed = albumProjectInputSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Некоректні дані проєкту",
      };
    }

    const project = await db.albumProject.create({
      data: {
        studioId: session.studioId,
        title: parsed.data.title,
        schoolName: parsed.data.schoolName ?? null,
        className: parsed.data.className ?? null,
        shootId: parsed.data.shootId ?? null,
        clientId: parsed.data.clientId ?? null,
        maxPortraitsPerChild: parsed.data.maxPortraitsPerChild,
        maxCommonLikes: parsed.data.maxCommonLikes,
        allowDownload: parsed.data.allowDownload,
        commonDriveUrl: parsed.data.commonDriveUrl ?? null,
        deadline: parsed.data.deadline ?? null,
        notes: parsed.data.notes ?? null,
      },
      select: { id: true, shootId: true },
    });

    revalidatePath("/albums");
    if (project.shootId) revalidatePath(`/shoots/${project.shootId}`);
    return { ok: true, data: { id: project.id } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Помилка створення альбому",
    };
  }
}

export async function updateAlbumProjectAction(
  projectId: string,
  input: unknown
): Promise<ActionResult> {
  try {
    const session = await requireAdminSession();
    await getStudioTimezone(session.studioId);
    const parsed = albumProjectInputSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Некоректні дані проєкту",
      };
    }

    const owned = await db.albumProject.findFirst({
      where: { id: projectId, studioId: session.studioId },
      select: { id: true },
    });
    if (!owned) return { ok: false, error: "Проєкт не знайдено" };

    const updated = await db.albumProject.update({
      where: { id: projectId },
      data: {
        title: parsed.data.title,
        schoolName: parsed.data.schoolName ?? null,
        className: parsed.data.className ?? null,
        shootId: parsed.data.shootId ?? null,
        clientId: parsed.data.clientId ?? null,
        maxPortraitsPerChild: parsed.data.maxPortraitsPerChild,
        maxCommonLikes: parsed.data.maxCommonLikes,
        allowDownload: parsed.data.allowDownload,
        commonDriveUrl: parsed.data.commonDriveUrl ?? null,
        deadline: parsed.data.deadline ?? null,
        notes: parsed.data.notes ?? null,
      },
      select: { classToken: true, shootId: true },
    });

    revalidatePath("/albums");
    revalidatePath(`/albums/${projectId}`);
    revalidatePath(`/s/album/${updated.classToken}`);
    if (updated.shootId) revalidatePath(`/shoots/${updated.shootId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Помилка оновлення проєкту",
    };
  }
}

export async function deleteAlbumProjectAction(
  projectId: string
): Promise<ActionResult> {
  try {
    const session = await requireAdminSession();
    const owned = await db.albumProject.findFirst({
      where: { id: projectId, studioId: session.studioId },
      select: { id: true },
    });
    if (!owned) return { ok: false, error: "Проєкт не знайдено" };

    const photos = await db.albumPhoto.findMany({
      where: { projectId, storageKey: { not: null } },
      select: { storageKey: true },
    });
    const keys = photos
      .map((p) => p.storageKey)
      .filter((k): k is string => Boolean(k));
    if (keys.length > 0) {
      await deleteR2Objects(keys);
    }

    const deleted = await db.albumProject.delete({
      where: { id: projectId },
      select: { shootId: true },
    });

    revalidatePath("/albums");
    if (deleted.shootId) revalidatePath(`/shoots/${deleted.shootId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Помилка видалення альбому",
    };
  }
}

export async function addAlbumStudentAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await requireAdminSession();
    const parsed = albumStudentInputSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Некоректні дані учня",
      };
    }

    const owned = await db.albumProject.findFirst({
      where: { id: parsed.data.projectId, studioId: session.studioId },
      select: { id: true },
    });
    if (!owned) return { ok: false, error: "Проєкт не знайдено" };

    const existing = await db.albumStudent.findMany({
      where: { projectId: parsed.data.projectId },
      select: { pinCode: true, sortOrder: true },
    });
    const usedPins = new Set(existing.map((e) => e.pinCode));
    const maxSort = existing.reduce((m, e) => Math.max(m, e.sortOrder), 0);

    const created = await db.albumStudent.create({
      data: {
        projectId: parsed.data.projectId,
        name: parsed.data.name,
        bookCaption: parsed.data.bookCaption ?? parsed.data.name,
        pinCode: generateUniquePin(usedPins),
        parentName: parsed.data.parentName ?? null,
        parentContact: parsed.data.parentContact ?? null,
        sortOrder: maxSort + 1,
      },
      select: { id: true },
    });

    revalidatePath(`/albums/${parsed.data.projectId}`);
    revalidatePath("/albums");
    return { ok: true, data: { id: created.id } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Не вдалося додати учня",
    };
  }
}

export async function bulkAddAlbumStudentsAction(
  projectId: string,
  rawNames: string
): Promise<ActionResult<{ addedCount: number }>> {
  try {
    const session = await requireAdminSession();
    const owned = await db.albumProject.findFirst({
      where: { id: projectId, studioId: session.studioId },
      select: { id: true },
    });
    if (!owned) return { ok: false, error: "Проєкт не знайдено" };
    const lines = rawNames
      .split(/\r?\n/)
      .map((l) => l.trim().replace(/^\d+[.)]\s*/, ""))
      .filter(Boolean);

    if (lines.length === 0) {
      return { ok: false, error: "Вставте хоча б одне ім’я учня (кожен з нового рядка)" };
    }
    if (lines.length > 120) {
      return { ok: false, error: "Максимум 120 учнів за одне додавання" };
    }

    const existing = await db.albumStudent.findMany({
      where: { projectId },
      select: { pinCode: true, sortOrder: true },
    });
    const usedPins = new Set(existing.map((e) => e.pinCode));
    let sortCursor = existing.reduce((m, e) => Math.max(m, e.sortOrder), 0);

    await db.albumStudent.createMany({
      data: lines.map((name) => {
        sortCursor += 1;
        return {
          projectId,
          name,
          bookCaption: name,
          pinCode: generateUniquePin(usedPins),
          sortOrder: sortCursor,
        };
      }),
    });

    revalidatePath(`/albums/${projectId}`);
    revalidatePath("/albums");
    return { ok: true, data: { addedCount: lines.length } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Помилка масового додавання",
    };
  }
}

export async function deleteAlbumStudentAction(
  studentId: string
): Promise<ActionResult> {
  try {
    const session = await requireAdminSession();
    const student = await db.albumStudent.findFirst({
      where: { id: studentId, project: { studioId: session.studioId } },
      include: {
        photos: { select: { storageKey: true } },
      },
    });
    if (!student) return { ok: false, error: "Учня не знайдено" };

    const keys = student.photos
      .map((p) => p.storageKey)
      .filter((k): k is string => Boolean(k));
    if (keys.length > 0) {
      await deleteR2Objects(keys);
    }

    await db.albumStudent.delete({ where: { id: studentId } });
    revalidatePath(`/albums/${student.projectId}`);
    revalidatePath("/albums");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Помилка видалення учня",
    };
  }
}

export async function updateAlbumStudentMetaAction(
  studentId: string,
  data: {
    name: string;
    bookCaption?: string | null;
    pinCode?: string;
    status?: "PENDING" | "IN_PROGRESS" | "CONFIRMED";
  }
): Promise<ActionResult> {
  try {
    const session = await requireAdminSession();
    const trimmedName = data.name.trim();
    if (!trimmedName) return { ok: false, error: "Ім’я не може бути порожнім" };
    const cleanPin = data.pinCode?.trim();
    if (cleanPin && !/^\d{4}$/.test(cleanPin)) {
      return { ok: false, error: "PIN має складатись із 4 цифр" };
    }

    const ownedStudent = await db.albumStudent.findFirst({
      where: { id: studentId, project: { studioId: session.studioId } },
      select: { id: true },
    });
    if (!ownedStudent) return { ok: false, error: "Учня не знайдено" };

    const updated = await db.albumStudent.update({
      where: { id: studentId },
      data: {
        name: trimmedName,
        bookCaption: data.bookCaption?.trim() || trimmedName,
        ...(cleanPin ? { pinCode: cleanPin } : {}),
        ...(data.status
          ? {
              status: data.status,
              confirmedAt: data.status === "CONFIRMED" ? new Date() : null,
            }
          : {}),
      },
      select: { projectId: true },
    });

    revalidatePath(`/albums/${updated.projectId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Помилка оновлення учня",
    };
  }
}

export async function addAlbumPhotosBatchAction(
  items: unknown[]
): Promise<ActionResult<{ addedCount: number }>> {
  try {
    const session = await requireAdminSession();
    const valid: Array<{
      projectId: string;
      studentId: string | null;
      kind: "INDIVIDUAL" | "COMMON";
      filename: string;
      previewUrl: string;
      downloadUrl: string | null;
      storageKey: string | null;
      sortOrder: number;
    }> = [];

    for (const raw of items) {
      const parsed = albumPhotoInputSchema.safeParse(raw);
      if (!parsed.success) {
        return {
          ok: false,
          error: parsed.error.issues[0]?.message || "Некоректні дані фото",
        };
      }
      valid.push({
        projectId: parsed.data.projectId,
        studentId: parsed.data.kind === "INDIVIDUAL" ? parsed.data.studentId ?? null : null,
        kind: parsed.data.kind,
        filename: parsed.data.filename,
        previewUrl: parsed.data.previewUrl,
        downloadUrl: parsed.data.downloadUrl ?? null,
        storageKey: parsed.data.storageKey ?? null,
        sortOrder: parsed.data.sortOrder,
      });
    }

    if (valid.length === 0) return { ok: false, error: "Немає фото для збереження" };

    const projectId = valid[0].projectId;
    const owned = await db.albumProject.findFirst({
      where: { id: projectId, studioId: session.studioId },
      select: { id: true },
    });
    if (!owned) return { ok: false, error: "Проєкт не знайдено" };

    await db.albumPhoto.createMany({ data: valid });
    revalidatePath(`/albums/${projectId}`);
    return { ok: true, data: { addedCount: valid.length } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Помилка збереження фото",
    };
  }
}

export async function importDriveToAlbumAction(params: {
  projectId: string;
  folderUrl: string;
  studentId?: string | null;
}): Promise<ActionResult<{ importedCount: number; skippedCount: number }>> {
  try {
    const session = await requireAdminSession();
    const project = await db.albumProject.findFirst({
      where: { id: params.projectId, studioId: session.studioId },
      select: { id: true },
    });
    if (!project) return { ok: false, error: "Проєкт не знайдено" };

    const kind = params.studentId ? "INDIVIDUAL" : "COMMON";
    const files = await listPublicDriveFolderImages(params.folderUrl);

    const existing = await db.albumPhoto.findMany({
      where: {
        projectId: params.projectId,
        kind,
        ...(params.studentId ? { studentId: params.studentId } : {}),
      },
      select: { filename: true, sortOrder: true },
    });

    const existingNames = new Set(existing.map((e) => e.filename.toLowerCase()));
    let maxOrder = existing.reduce((m, e) => Math.max(m, e.sortOrder), 0);

    const toInsert = files
      .filter((f) => !existingNames.has(f.filename.toLowerCase()))
      .map((f) => {
        maxOrder += 1;
        return {
          projectId: params.projectId,
          studentId: params.studentId || null,
          kind: kind as "INDIVIDUAL" | "COMMON",
          filename: f.filename,
          previewUrl: f.previewUrl,
          downloadUrl: f.downloadUrl,
          sortOrder: maxOrder,
        };
      });

    if (toInsert.length > 0) {
      await db.albumPhoto.createMany({ data: toInsert });
    }

    if (kind === "COMMON") {
      await db.albumProject.update({
        where: { id: params.projectId },
        data: { commonDriveUrl: params.folderUrl.trim() },
      });
    }

    revalidatePath(`/albums/${params.projectId}`);
    return {
      ok: true,
      data: {
        importedCount: toInsert.length,
        skippedCount: files.length - toInsert.length,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Помилка імпорту з Google Drive",
    };
  }
}

export async function deleteAlbumPhotoAction(
  photoId: string
): Promise<ActionResult> {
  try {
    const session = await requireAdminSession();
    const photo = await db.albumPhoto.findFirst({
      where: { id: photoId, project: { studioId: session.studioId } },
      select: { projectId: true, storageKey: true },
    });
    if (!photo) return { ok: false, error: "Фото не знайдено" };

    if (photo.storageKey) {
      await deleteR2Objects([photo.storageKey]);
    }
    await db.albumPhoto.delete({ where: { id: photoId } });
    revalidatePath(`/albums/${photo.projectId}`);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Помилка видалення фото",
    };
  }
}

/* -------------------------------------------------------------------------- */
/*                           Public Parent Actions                            */
/* -------------------------------------------------------------------------- */

export interface ParentPortalPayload {
  student: {
    id: string;
    accessToken: string;
    name: string;
    bookCaption: string;
    parentName: string;
    parentContact: string;
    parentComment: string;
    status: "PENDING" | "IN_PROGRESS" | "CONFIRMED";
    confirmedAt: string | null;
  };
  individualPhotos: Array<{
    id: string;
    filename: string;
    tags: string[];
    comment: string;
  }>;
  commonPhotos: Array<{
    id: string;
    filename: string;
    isLiked: boolean;
    comment: string;
    totalLikes: number;
  }>;
}

export async function loadStudentPortalData(
  studentToken: string
): Promise<ParentPortalPayload | null> {
  const student = await db.albumStudent.findUnique({
    where: { accessToken: studentToken },
    include: {
      project: {
        select: {
          id: true,
          photos: {
            orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
            include: {
              choices: {
                select: { studentId: true, isLiked: true, tags: true, comment: true },
              },
            },
          },
        },
      },
    },
  });

  if (!student) return null;

  const individualPhotos = student.project.photos
    .filter((p) => p.kind === "INDIVIDUAL" && p.studentId === student.id)
    .map((p) => {
      const own = p.choices.find((c) => c.studentId === student.id);
      return {
        id: p.id,
        filename: p.filename,
        tags: own?.tags ?? [],
        comment: own?.comment ?? "",
      };
    });

  const commonPhotos = student.project.photos
    .filter((p) => p.kind === "COMMON")
    .map((p) => {
      const own = p.choices.find((c) => c.studentId === student.id);
      const totalLikes = p.choices.filter((c) => c.isLiked).length;
      return {
        id: p.id,
        filename: p.filename,
        isLiked: own?.isLiked ?? false,
        comment: own?.comment ?? "",
        totalLikes,
      };
    });

  return {
    student: {
      id: student.id,
      accessToken: student.accessToken,
      name: student.name,
      bookCaption: student.bookCaption || student.name,
      parentName: student.parentName || "",
      parentContact: student.parentContact || "",
      parentComment: student.parentComment || "",
      status: student.status,
      confirmedAt: student.confirmedAt ? student.confirmedAt.toISOString() : null,
    },
    individualPhotos,
    commonPhotos,
  };
}

export async function verifyStudentPinAction(params: {
  classToken: string;
  studentId: string;
  pinCode: string;
}): Promise<ActionResult<ParentPortalPayload>> {
  try {
    const cleanPin = params.pinCode.trim();
    if (!/^\d{4}$/.test(cleanPin)) {
      return { ok: false, error: "Введіть 4-значний PIN-код" };
    }

    const project = await db.albumProject.findUnique({
      where: { classToken: params.classToken },
      select: { id: true },
    });
    if (!project) return { ok: false, error: "Проєкт альбому не знайдено" };

    const student = await db.albumStudent.findFirst({
      where: { id: params.studentId, projectId: project.id },
      select: { accessToken: true, pinCode: true },
    });
    if (!student) return { ok: false, error: "Учня не знайдено" };
    if (student.pinCode !== cleanPin) {
      return { ok: false, error: "Невірний PIN-код. Перевірте код у класного керівника або фотографа." };
    }

    const payload = await loadStudentPortalData(student.accessToken);
    if (!payload) return { ok: false, error: "Не вдалося завантажити дані" };
    return { ok: true, data: payload };
  } catch {
    return { ok: false, error: "Помилка перевірки доступу" };
  }
}

export async function saveAlbumChoiceAction(
  input: unknown
): Promise<ActionResult<{ totalLikesForPhoto?: number }>> {
  try {
    const parsed = albumChoiceInputSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Некоректні дані вибору",
      };
    }

    const student = await db.albumStudent.findUnique({
      where: { accessToken: parsed.data.studentToken },
      include: {
        project: {
          select: {
            id: true,
            classToken: true,
            maxCommonLikes: true,
          },
        },
      },
    });
    if (!student) return { ok: false, error: "Доступ заборонено" };

    const photo = await db.albumPhoto.findUnique({
      where: { id: parsed.data.photoId },
      select: { id: true, projectId: true, kind: true, studentId: true },
    });
    if (!photo || photo.projectId !== student.projectId) {
      return { ok: false, error: "Фото не знайдено" };
    }
    if (photo.kind === "INDIVIDUAL" && photo.studentId !== student.id) {
      return { ok: false, error: "Немає доступу до портрета іншої дитини" };
    }

    if (photo.kind === "COMMON" && parsed.data.isLiked) {
      const currentLikedCount = await db.albumStudentChoice.count({
        where: {
          studentId: student.id,
          isLiked: true,
          photoId: { not: photo.id },
          photo: { kind: "COMMON" },
        },
      });
      if (currentLikedCount >= student.project.maxCommonLikes) {
        return {
          ok: false,
          error: `Досягнуто ліміт лайків спільних фото (${student.project.maxCommonLikes} шт.)`,
        };
      }
    }

    await db.albumStudentChoice.upsert({
      where: {
        studentId_photoId: {
          studentId: student.id,
          photoId: photo.id,
        },
      },
      create: {
        studentId: student.id,
        photoId: photo.id,
        isLiked: photo.kind === "COMMON" ? Boolean(parsed.data.isLiked) : false,
        tags: photo.kind === "INDIVIDUAL" ? parsed.data.tags ?? [] : [],
        comment: parsed.data.comment ?? null,
      },
      update: {
        ...(parsed.data.isLiked !== undefined && photo.kind === "COMMON"
          ? { isLiked: parsed.data.isLiked }
          : {}),
        ...(parsed.data.tags !== undefined && photo.kind === "INDIVIDUAL"
          ? { tags: parsed.data.tags }
          : {}),
        ...(parsed.data.comment !== undefined
          ? { comment: parsed.data.comment ?? null }
          : {}),
      },
    });

    if (student.status === "PENDING") {
      await db.albumStudent.update({
        where: { id: student.id },
        data: { status: "IN_PROGRESS" },
      });
    }

    const totalLikesForPhoto =
      photo.kind === "COMMON"
        ? await db.albumStudentChoice.count({
            where: { photoId: photo.id, isLiked: true },
          })
        : undefined;

    revalidatePath(`/albums/${student.projectId}`);
    return { ok: true, data: { totalLikesForPhoto } };
  } catch {
    return { ok: false, error: "Не вдалося зберегти вибір" };
  }
}

export async function confirmAlbumSelectionAction(
  input: unknown
): Promise<ActionResult> {
  try {
    const parsed = albumStudentConfirmSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Перевірте заповнені поля",
      };
    }

    const student = await db.albumStudent.findUnique({
      where: { accessToken: parsed.data.studentToken },
      include: {
        project: { select: { id: true, studioId: true, title: true, classToken: true } },
        choices: {
          include: {
            photo: { select: { id: true, filename: true, kind: true } },
          },
        },
      },
    });

    if (!student) return { ok: false, error: "Доступ заборонено" };

    await db.albumStudent.update({
      where: { id: student.id },
      data: {
        bookCaption: parsed.data.bookCaption,
        parentName: parsed.data.parentName ?? null,
        parentContact: parsed.data.parentContact ?? null,
        parentComment: parsed.data.parentComment ?? null,
        status: "CONFIRMED",
        confirmedAt: new Date(),
      },
    });

    const individualPicked = student.choices.filter(
      (c) => c.photo.kind === "INDIVIDUAL" && c.tags.length > 0
    );
    const coverChoice = individualPicked.find((c) => c.tags.includes("COVER"));
    const commonLiked = student.choices.filter(
      (c) => c.photo.kind === "COMMON" && c.isLiked
    );

    await notifyAlbumStudentConfirmed({
      studioId: student.project.studioId,
      projectId: student.project.id,
      projectTitle: student.project.title,
      studentName: student.name,
      bookCaption: parsed.data.bookCaption,
      coverFilename: coverChoice?.photo.filename ?? null,
      individualPickedCount: individualPicked.length,
      commonLikedCount: commonLiked.length,
      parentName: parsed.data.parentName,
      parentComment: parsed.data.parentComment,
    });

    revalidatePath(`/albums/${student.project.id}`);
    revalidatePath(`/s/album/${student.project.classToken}`);
    revalidatePath(`/s/album/s/${student.accessToken}`);
    return { ok: true };
  } catch {
    return { ok: false, error: "Не вдалося підтвердити вибір" };
  }
}
