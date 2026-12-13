"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import { notifyModelReleaseSigned } from "@/lib/telegram";
import { modelReleaseInputSchema, type ActionResult } from "@/lib/validations";

export async function signModelReleaseAdminAction(input: {
  shootId: string;
  signerName: string;
  signerDocument?: string;
  signatureDataUrl: string;
}): Promise<ActionResult> {
  const session = await requireAdminSession();

  const parsed = modelReleaseInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації підпису",
    };
  }

  const shoot = await db.shoot.findFirst({
    where: { id: parsed.data.shootId, studioId: session.studioId },
    select: { id: true, clientToken: true },
  });
  if (!shoot) {
    return { ok: false, error: "Зйомку не знайдено" };
  }

  await db.modelRelease.upsert({
    where: { shootId: shoot.id },
    create: {
      shootId: shoot.id,
      signerName: parsed.data.signerName,
      signerDocument: parsed.data.signerDocument,
      signatureDataUrl: parsed.data.signatureDataUrl,
    },
    update: {
      signerName: parsed.data.signerName,
      signerDocument: parsed.data.signerDocument,
      signatureDataUrl: parsed.data.signatureDataUrl,
      signedAt: new Date(),
    },
  });

  revalidatePath(`/shoots/${shoot.id}`);
  revalidatePath(`/s/client/${shoot.clientToken}`);
  return { ok: true };
}

const clientSignSchema = modelReleaseInputSchema
  .omit({ shootId: true })
  .extend({ clientToken: z.string().uuid() });

export async function signModelReleaseClientAction(input: {
  clientToken: string;
  signerName: string;
  signerDocument?: string;
  signatureDataUrl: string;
}): Promise<ActionResult> {
  const parsed = clientSignSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації підпису",
    };
  }

  const shoot = await db.shoot.findUnique({
    where: { clientToken: parsed.data.clientToken },
    select: { id: true, title: true, studioId: true },
  });
  if (!shoot) {
    return { ok: false, error: "Зйомку не знайдено" };
  }

  await db.modelRelease.upsert({
    where: { shootId: shoot.id },
    create: {
      shootId: shoot.id,
      signerName: parsed.data.signerName,
      signerDocument: parsed.data.signerDocument,
      signatureDataUrl: parsed.data.signatureDataUrl,
    },
    update: {
      signerName: parsed.data.signerName,
      signerDocument: parsed.data.signerDocument,
      signatureDataUrl: parsed.data.signatureDataUrl,
      signedAt: new Date(),
    },
  });

  await notifyModelReleaseSigned({
    studioId: shoot.studioId,
    shootId: shoot.id,
    shootTitle: shoot.title,
    signerName: parsed.data.signerName,
  });

  revalidatePath(`/s/client/${parsed.data.clientToken}`);
  revalidatePath(`/shoots/${shoot.id}`);
  return { ok: true };
}
