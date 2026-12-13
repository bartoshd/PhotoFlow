import { cookies } from "next/headers";
import type { StudioStatus } from "@prisma/client";
import { db } from "@/lib/db";
import {
  ACTIVE_STUDIO_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  verifySessionTokenPayload,
  type SessionRole,
} from "./auth";

export interface AdminSessionContext {
  userId: string;
  studioId: string;
  homeStudioId: string;
  role: SessionRole;
  email: string;
  name: string;
  studioName: string;
  studioSlug: string;
  studioStatus: StudioStatus;
  isImpersonating: boolean;
}

export async function getAdminSession(): Promise<AdminSessionContext | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = await verifySessionTokenPayload(token);
  if (!payload) return null;

  let homeStudioId = payload.studioId;
  let role: SessionRole = payload.role;
  let userEmail = payload.email;
  let userName = payload.name;

  if (payload.userId !== "env-superadmin") {
    const user = await db.user.findUnique({
      where: { id: payload.userId },
      include: {
        studio: {
          select: {
            id: true,
            name: true,
            slug: true,
            status: true,
            expiresAt: true,
          },
        },
      },
    });
    if (!user || !user.isActive) return null;

    if (user.role !== "SUPER_ADMIN") {
      if (user.studio.status !== "APPROVED") return null;
      if (user.studio.expiresAt && user.studio.expiresAt.getTime() < Date.now()) {
        return null;
      }
    }

    homeStudioId = user.studioId;
    role = user.role;
    userEmail = user.email;
    userName = user.name;
  }

  let effectiveStudioId = homeStudioId;
  if (role === "SUPER_ADMIN") {
    const requestedStudioId = cookieStore.get(ACTIVE_STUDIO_COOKIE_NAME)?.value?.trim();
    if (requestedStudioId) {
      const targetStudio = await db.studio.findUnique({
        where: { id: requestedStudioId },
        select: { id: true },
      });
      if (targetStudio) {
        effectiveStudioId = targetStudio.id;
      }
    }
  }

  const studio = await db.studio.findUnique({
    where: { id: effectiveStudioId },
    select: { id: true, name: true, slug: true, status: true },
  });

  if (!studio) return null;

  return {
    userId: payload.userId,
    studioId: studio.id,
    homeStudioId,
    role,
    email: userEmail,
    name: userName,
    studioName: studio.name,
    studioSlug: studio.slug,
    studioStatus: studio.status,
    isImpersonating: studio.id !== homeStudioId,
  };
}

export async function isAuthenticatedAdmin(): Promise<boolean> {
  const session = await getAdminSession();
  return session !== null;
}

export async function requireAdminSession(): Promise<AdminSessionContext> {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("Unauthorized");
  }
  return session;
}

export async function requireSuperAdminSession(): Promise<AdminSessionContext> {
  const session = await requireAdminSession();
  if (session.role !== "SUPER_ADMIN") {
    throw new Error("Forbidden: SuperAdmin access required");
  }
  return session;
}
