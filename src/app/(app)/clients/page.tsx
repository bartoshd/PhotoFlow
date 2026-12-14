import type { Currency } from "@prisma/client";
import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import {
  ClientsDirectory,
  type ClientListItem,
} from "@/components/clients/clients-directory";

export const dynamic = "force-dynamic";

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const session = await requireAdminSession();
  const [{ new: openNew }, clients] = await Promise.all([
    searchParams,
    db.client.findMany({
      where: { studioId: session.studioId },
    include: {
      shoots: {
        where: { status: { not: "CANCELLED" } },
        select: { price: true, currency: true, startTime: true },
        orderBy: { startTime: "desc" },
      },
      activities: {
        orderBy: { createdAt: "desc" },
        take: 15,
      },
    },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const items: ClientListItem[] = clients.map((c) => {
    const ltvByCurrency: Partial<Record<Currency, number>> = {};
    for (const s of c.shoots) {
      ltvByCurrency[s.currency] =
        (ltvByCurrency[s.currency] ?? 0) + Number(s.price);
    }

    return {
      id: c.id,
      type: c.type,
      name: c.name,
      companyName: c.companyName,
      billingAddress: c.billingAddress,
      email: c.email,
      phone: c.phone,
      whatsapp: c.whatsapp,
      telegram: c.telegram,
      instagram: c.instagram,
      facebook: c.facebook,
      avatarUrl: c.avatarUrl,
      language: c.language,
      birthDate: c.birthDate ? c.birthDate.toISOString() : null,
      followUpAt: c.followUpAt ? c.followUpAt.toISOString() : null,
      followUpNote: c.followUpNote,
      tags: c.tags,
      notes: c.notes,
      shootsCount: c.shoots.length,
      lastShootDate: c.shoots[0]?.startTime.toISOString() ?? null,
      ltvByCurrency,
      activities: c.activities.map((a) => ({
        id: a.id,
        type: a.type,
        content: a.content,
        createdAt: a.createdAt.toISOString(),
      })),
    };
  });

  return <ClientsDirectory clients={items} openNewDialog={openNew === "1"} />;
}
