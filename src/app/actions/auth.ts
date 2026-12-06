"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
  verifyAdminPassword,
} from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";

const loginSchema = z.object({
  password: z.string().min(1),
  next: z.string().optional(),
});

export interface LoginActionState {
  error?: string;
}

export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData
): Promise<LoginActionState> {
  const dict = getDictionary("uk");

  if (!process.env.ADMIN_PASSWORD) {
    return { error: dict.auth.missingConfig };
  }

  const parsed = loginSchema.safeParse({
    password: formData.get("password"),
    next: formData.get("next") || undefined,
  });

  if (!parsed.success) {
    return { error: dict.auth.invalidPassword };
  }

  const isValid = await verifyAdminPassword(parsed.data.password);
  if (!isValid) {
    return { error: dict.auth.invalidPassword };
  }

  const token = await createSessionToken();
  const cookieStore = await cookies();
  const opts = getSessionCookieOptions();
  cookieStore.set(opts.name, token, {
    httpOnly: opts.httpOnly,
    sameSite: opts.sameSite,
    path: opts.path,
    maxAge: opts.maxAge,
    secure: opts.secure,
  });

  const nextPath = parsed.data.next;
  const safeNext =
    nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
      ? nextPath
      : "/";

  redirect(safeNext);
}

export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  redirect("/login");
}
