"use server";

import crypto from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  ACTIVE_STUDIO_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  createSessionToken,
  getSessionCookieOptions,
  hashPassword,
  verifyAdminPassword,
  verifyPasswordHash,
} from "@/lib/auth";
import { db } from "@/lib/db";
import { resolveDefaultInvoiceLocale } from "@/lib/studio-timezone";
import { notifyNewStudioRegistered } from "@/lib/telegram";
import { registerStudioSchema } from "@/lib/validations";

const loginSchema = z.object({
  email: z.string().trim().optional(),
  password: z.string().min(1),
  next: z.string().optional(),
});

export interface LoginActionState {
  error?: string;
}

export interface RegisterActionState {
  error?: string;
  success?: boolean;
  studioName?: string;
  studioSlug?: string;
}

const CYR_MAP: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "h",
  ґ: "g",
  д: "d",
  е: "e",
  є: "ye",
  ж: "zh",
  з: "z",
  и: "y",
  і: "i",
  ї: "yi",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "kh",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "shch",
  ь: "",
  ю: "yu",
  я: "ya",
  ы: "y",
  э: "e",
  ё: "yo",
  ъ: "",
};

function slugifyStudioName(name: string): string {
  const lower = name.trim().toLowerCase();
  let out = "";
  for (const ch of lower) {
    if (ch in CYR_MAP) {
      out += CYR_MAP[ch];
    } else if (/[a-z0-9]/.test(ch)) {
      out += ch;
    } else if (/[\s_-]/.test(ch)) {
      out += "-";
    }
  }
  const clean = out.replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 36);
  return clean || `studio-${crypto.randomBytes(3).toString("hex")}`;
}

async function generateUniqueSlug(name: string): Promise<string> {
  const base = slugifyStudioName(name);
  const existing = await db.studio.findUnique({
    where: { slug: base },
    select: { id: true },
  });
  if (!existing) return base;
  for (let i = 0; i < 6; i++) {
    const candidate = `${base}-${crypto.randomBytes(2).toString("hex")}`;
    const taken = await db.studio.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!taken) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  const opts = getSessionCookieOptions();
  cookieStore.set(opts.name, token, {
    httpOnly: opts.httpOnly,
    sameSite: opts.sameSite,
    path: opts.path,
    maxAge: opts.maxAge,
    secure: opts.secure,
  });
  cookieStore.delete(ACTIVE_STUDIO_COOKIE_NAME);
}

export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData
): Promise<LoginActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email")?.toString() || undefined,
    password: formData.get("password"),
    next: formData.get("next") || undefined,
  });

  if (!parsed.success) {
    return { error: "Введіть Email та пароль" };
  }

  const email = parsed.data.email?.trim().toLowerCase();
  const password = parsed.data.password;

  if (!email) {
    if (!process.env.ADMIN_PASSWORD) {
      return { error: "Введіть Email студії та пароль" };
    }

    const isValidMaster = await verifyAdminPassword(password);
    if (!isValidMaster) {
      return { error: "Невірний Email або пароль" };
    }

    const token = await createSessionToken({
      userId: "env-superadmin",
      studioId: "default",
      role: "SUPER_ADMIN",
      email: "superadmin@photoflow",
      name: "SuperAdmin",
    });
    await setSessionCookie(token);
  } else {
    const user = await db.user.findUnique({
      where: { email },
      include: { studio: true },
    });

    if (!user || !user.isActive) {
      return { error: "Невірний Email або пароль" };
    }

    const passwordOk = await verifyPasswordHash(password, user.passwordHash);
    if (!passwordOk) {
      return { error: "Невірний Email або пароль" };
    }

    if (user.role !== "SUPER_ADMIN") {
      if (user.studio.status === "PENDING") {
        return {
          error:
            "Ваша студія ще очікує підтвердження адміністратором. Після аппруву ви зможете увійти.",
        };
      }
      if (user.studio.status === "SUSPENDED") {
        return {
          error: "Доступ до цієї студії призупинено. Зверніться до адміністратора платформи.",
        };
      }
      if (user.studio.expiresAt && user.studio.expiresAt < new Date()) {
        return {
          error: "Термін доступу (підписки) вашої студії закінчився. Зверніться до адміністратора.",
        };
      }
    }

    await db.user
      .update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      })
      .catch(() => null);

    const token = await createSessionToken({
      userId: user.id,
      studioId: user.studioId,
      role: user.role,
      email: user.email,
      name: user.name,
    });
    await setSessionCookie(token);
  }

  const nextPath = parsed.data.next;
  const safeNext =
    nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
      ? nextPath
      : "/";

  redirect(safeNext);
}

export async function registerStudioAction(
  _prevState: RegisterActionState,
  formData: FormData
): Promise<RegisterActionState> {
  const parsed = registerStudioSchema.safeParse({
    studioName: formData.get("studioName")?.toString() ?? "",
    ownerName: formData.get("ownerName")?.toString() ?? "",
    email: formData.get("email")?.toString() ?? "",
    phone: formData.get("phone")?.toString(),
    telegramHandle: formData.get("telegramHandle")?.toString(),
    digestTimezone: formData.get("digestTimezone")?.toString() || "Europe/Berlin",
    password: formData.get("password")?.toString() ?? "",
    confirmPassword: formData.get("confirmPassword")?.toString() ?? "",
    note: formData.get("note")?.toString(),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Перевірте заповнені поля",
    };
  }

  const email = parsed.data.email.toLowerCase();
  const existingUser = await db.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existingUser) {
    return { error: "Користувач з таким Email вже зареєстрований" };
  }

  const slug = await generateUniqueSlug(parsed.data.studioName);
  const passwordHash = await hashPassword(parsed.data.password);
  const studioId = crypto.randomUUID();

  const noteParts = [
    parsed.data.telegramHandle ? `Telegram: ${parsed.data.telegramHandle}` : null,
    parsed.data.note ? parsed.data.note : null,
  ]
    .filter(Boolean)
    .join(" · ");

  await db.$transaction(async (tx) => {
    await tx.studio.create({
      data: {
        id: studioId,
        slug,
        name: parsed.data.studioName,
        ownerName: parsed.data.ownerName,
        ownerEmail: email,
        ownerPhone: parsed.data.phone ?? null,
        status: "PENDING",
        plan: "TRIAL",
        notes: noteParts || null,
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

  await notifyNewStudioRegistered({
    studioId,
    studioName: parsed.data.studioName,
    slug,
    ownerName: parsed.data.ownerName,
    email,
    phone: parsed.data.phone,
    telegramHandle: parsed.data.telegramHandle,
    note: parsed.data.note,
  });

  return {
    success: true,
    studioName: parsed.data.studioName,
    studioSlug: slug,
  };
}

export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  cookieStore.delete(ACTIVE_STUDIO_COOKIE_NAME);
  redirect("/login");
}
