"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  ACTIVE_STUDIO_COOKIE_NAME,
  getSessionCookieOptions,
  hashPassword,
} from "@/lib/auth";
import { db } from "@/lib/db";
import { requireSuperAdminSession } from "@/lib/server-auth";
import { resolveDefaultInvoiceLocale } from "@/lib/studio-timezone";
import {
  superAdminCreateStudioSchema,
  superAdminUpdateStudioSchema,
  type ActionResult,
} from "@/lib/validations";

export async function approveStudioAction(studioId: string): Promise<ActionResult> {
  await requireSuperAdminSession();
  if (!studioId) return { ok: false, error: "Не вказано студію" };

  await db.studio.update({
    where: { id: studioId },
    data: {
      status: "APPROVED",
      approvedAt: new Date(),
    },
  });

  revalidatePath("/superadmin");
  return { ok: true };
}

export async function suspendStudioAction(studioId: string): Promise<ActionResult> {
  await requireSuperAdminSession();
  if (studioId === "default") {
    return { ok: false, error: "Неможливо призупинити головну студію платформи" };
  }

  await db.studio.update({
    where: { id: studioId },
    data: { status: "SUSPENDED" },
  });

  revalidatePath("/superadmin");
  return { ok: true };
}

export async function updateStudioMetaAction(
  formData: FormData
): Promise<ActionResult> {
  await requireSuperAdminSession();

  const parsed = superAdminUpdateStudioSchema.safeParse({
    studioId: formData.get("studioId")?.toString() ?? "",
    status: formData.get("status")?.toString() ?? "PENDING",
    plan: formData.get("plan")?.toString() || "TRIAL",
    expiresAt: formData.get("expiresAt")?.toString(),
    notes: formData.get("notes")?.toString(),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Помилка валідації",
    };
  }

  if (parsed.data.studioId === "default" && parsed.data.status !== "APPROVED") {
    return { ok: false, error: "Головна студія має залишатися активною" };
  }

  await db.studio.update({
    where: { id: parsed.data.studioId },
    data: {
      status: parsed.data.status,
      plan: parsed.data.plan,
      expiresAt: parsed.data.expiresAt ?? null,
      notes: parsed.data.notes ?? null,
      ...(parsed.data.status === "APPROVED" ? { approvedAt: new Date() } : {}),
    },
  });

  revalidatePath("/superadmin");
  return { ok: true };
}

export async function createStudioManualAction(
  formData: FormData
): Promise<ActionResult<{ studioId: string }>> {
  await requireSuperAdminSession();

  const parsed = superAdminCreateStudioSchema.safeParse({
    studioName: formData.get("studioName")?.toString() ?? "",
    slug: formData.get("slug")?.toString() ?? "",
    ownerName: formData.get("ownerName")?.toString() ?? "",
    email: formData.get("email")?.toString() ?? "",
    password: formData.get("password")?.toString() ?? "",
    phone: formData.get("phone")?.toString(),
    digestTimezone: formData.get("digestTimezone")?.toString() || "Europe/Berlin",
    plan: formData.get("plan")?.toString() || "TRIAL",
    expiresAt: formData.get("expiresAt")?.toString(),
    notes: formData.get("notes")?.toString(),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Перевірте заповнені поля",
    };
  }

  const email = parsed.data.email.toLowerCase();
  const [slugExists, emailExists] = await Promise.all([
    db.studio.findUnique({ where: { slug: parsed.data.slug }, select: { id: true } }),
    db.user.findUnique({ where: { email }, select: { id: true } }),
  ]);

  if (slugExists) {
    return { ok: false, error: "Такий slug вже зайнятий іншою студією" };
  }
  if (emailExists) {
    return { ok: false, error: "Користувач з таким Email вже існує" };
  }

  const studioId = crypto.randomUUID();
  const passwordHash = await hashPassword(parsed.data.password);

  await db.$transaction(async (tx) => {
    await tx.studio.create({
      data: {
        id: studioId,
        slug: parsed.data.slug,
        name: parsed.data.studioName,
        ownerName: parsed.data.ownerName,
        ownerEmail: email,
        ownerPhone: parsed.data.phone ?? null,
        status: "APPROVED",
        plan: parsed.data.plan,
        approvedAt: new Date(),
        expiresAt: parsed.data.expiresAt ?? null,
        notes: parsed.data.notes ?? null,
      },
    });

    await tx.studioSettings.create({
      data: {
        studioId,
        businessName: parsed.data.studioName,
        ownerName: parsed.data.ownerName,
        email,
        phone: parsed.data.phone ?? null,
        digestTimezone: parsed.data.digestTimezone,
        invoiceLocale: resolveDefaultInvoiceLocale(parsed.data.digestTimezone),
        calendarToken: crypto.randomUUID(),
      },
    });

    await tx.user.create({
      data: {
        email,
        name: parsed.data.ownerName,
        passwordHash,
        role: "STUDIO_OWNER",
        studioId,
        isActive: true,
      },
    });
  });

  revalidatePath("/superadmin");
  return { ok: true, data: { studioId } };
}

export async function deleteStudioAction(studioId: string): Promise<ActionResult> {
  await requireSuperAdminSession();
  if (studioId === "default") {
    return { ok: false, error: "Головну студію неможливо видалити" };
  }

  await db.studio.delete({
    where: { id: studioId },
  });

  const cookieStore = await cookies();
  if (cookieStore.get(ACTIVE_STUDIO_COOKIE_NAME)?.value === studioId) {
    cookieStore.delete(ACTIVE_STUDIO_COOKIE_NAME);
  }

  revalidatePath("/superadmin");
  return { ok: true };
}

export async function switchActiveStudioAction(studioId: string | null): Promise<void> {
  const session = await requireSuperAdminSession();
  const cookieStore = await cookies();

  if (!studioId || studioId === session.homeStudioId) {
    cookieStore.delete(ACTIVE_STUDIO_COOKIE_NAME);
    redirect("/superadmin");
  }

  const target = await db.studio.findUnique({
    where: { id: studioId },
    select: { id: true },
  });
  if (!target) {
    cookieStore.delete(ACTIVE_STUDIO_COOKIE_NAME);
    redirect("/superadmin");
  }

  const opts = getSessionCookieOptions();
  cookieStore.set(ACTIVE_STUDIO_COOKIE_NAME, target.id, {
    httpOnly: true,
    sameSite: opts.sameSite,
    path: opts.path,
    maxAge: opts.maxAge,
    secure: opts.secure,
  });

  redirect("/");
}
