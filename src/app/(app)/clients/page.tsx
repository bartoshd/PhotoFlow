import type { Currency } from "@prisma/client";
import { db } from "@/lib/db";
import {
  ClientsDirectory,
  type ClientListItem,
} from "@/components/clients/clients-directory";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  const clients = await db.client.findMany({
    include: {
      shoots: {
        where: { status: { not: "CANCELLED" } },
        select: { price: true, currency: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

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
      telegram: c.telegram,
      instagram: c.instagram,
      notes: c.notes,
      shootsCount: c.shoots.length,
      ltvByCurrency,
    };
  });

  return <ClientsDirectory clients={items} />;
}
