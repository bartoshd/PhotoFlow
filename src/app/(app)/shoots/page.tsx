import { getCalendarFeedToken } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  ShootsWorkspace,
  type ShootListItem,
} from "@/components/shoots/shoots-workspace";

export const dynamic = "force-dynamic";

export default async function ShootsPage() {
  const [shoots, clients, calendarToken] = await Promise.all([
    db.shoot.findMany({
      include: {
        client: { select: { name: true, companyName: true } },
        expenses: { select: { amount: true, currency: true } },
        crew: { select: { fee: true, currency: true } },
      },
      orderBy: { startTime: "desc" },
    }),
    db.client.findMany({
      select: { id: true, name: true, companyName: true },
      orderBy: { name: "asc" },
    }),
    getCalendarFeedToken(),
  ]);

  const items: ShootListItem[] = shoots.map((s) => {
    const sameCurrencyExpenses =
      s.expenses
        .filter((e) => e.currency === s.currency)
        .reduce((acc, e) => acc + Number(e.amount), 0) +
      s.crew
        .filter((c) => c.currency === s.currency)
        .reduce((acc, c) => acc + Number(c.fee), 0);

    return {
      id: s.id,
      title: s.title,
      shootType: s.shootType,
      status: s.status,
      clientId: s.clientId,
      clientName: s.client.companyName
        ? `${s.client.name} (${s.client.companyName})`
        : s.client.name,
      startTime: s.startTime.toISOString(),
      endTime: s.endTime ? s.endTime.toISOString() : null,
      deliveryDeadline: s.deliveryDeadline
        ? s.deliveryDeadline.toISOString()
        : null,
      locationName: s.locationName,
      price: Number(s.price),
      deposit: Number(s.deposit),
      isDepositPaid: s.isDepositPaid,
      isFullyPaid: s.isFullyPaid,
      currency: s.currency,
      sameCurrencyExpenses,
    };
  });

  return (
    <ShootsWorkspace
      shoots={items}
      clients={clients}
      calendarFeedPath={`/api/calendar/${calendarToken}.ics`}
    />
  );
}
