import { db } from "@/lib/db";
import { requireSuperAdminSession } from "@/lib/server-auth";
import { SuperAdminWorkspace } from "@/components/superadmin/superadmin-workspace";

export const dynamic = "force-dynamic";

export default async function SuperAdminPage() {
  const session = await requireSuperAdminSession();

  const studios = await db.studio.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    include: {
      settings: {
        select: {
          digestTimezone: true,
          businessName: true,
          telegramChatId: true,
        },
      },
      users: {
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
          lastLoginAt: true,
        },
        orderBy: { createdAt: "asc" },
      },
      _count: {
        select: {
          clients: true,
          leads: true,
          shoots: true,
          albumProjects: true,
        },
      },
    },
  });

  const serializedStudios = studios.map((s) => ({
    id: s.id,
    slug: s.slug,
    name: s.name,
    ownerName: s.ownerName,
    contactEmail: s.ownerEmail,
    contactPhone: s.ownerPhone,
    status: s.status,
    plan: s.plan,
    notes: s.notes,
    approvedAt: s.approvedAt?.toISOString() ?? null,
    expiresAt: s.expiresAt?.toISOString() ?? null,
    createdAt: s.createdAt.toISOString(),
    timezone: s.settings?.digestTimezone ?? "Europe/Berlin",
    hasTelegramChat: Boolean(s.settings?.telegramChatId),
    counts: s._count,
    users: s.users.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      isActive: u.isActive,
      lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
    })),
  }));

  return (
    <SuperAdminWorkspace
      studios={serializedStudios}
      activeStudioId={session.studioId}
    />
  );
}
