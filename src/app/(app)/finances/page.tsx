import { db } from "@/lib/db";
import { FinancesWorkspace } from "@/components/finances/finances-workspace";

export const dynamic = "force-dynamic";

export default async function FinancesPage() {
  const [shoots, expenses, settings] = await Promise.all([
    db.shoot.findMany({
      where: { status: { not: "CANCELLED" } },
      select: {
        id: true,
        title: true,
        startTime: true,
        price: true,
        currency: true,
        crew: {
          select: { fee: true, currency: true, isPaid: true },
        },
      },
      orderBy: { startTime: "desc" },
    }),
    db.expense.findMany({
      include: { shoot: { select: { title: true } } },
      orderBy: { date: "desc" },
    }),
    db.studioSettings.findUnique({ where: { id: "default" } }),
  ]);

  return (
    <FinancesWorkspace
      shoots={shoots.map((s) => ({
        id: s.id,
        title: s.title,
        startTime: s.startTime.toISOString(),
        price: Number(s.price),
        currency: s.currency,
        crewFees: s.crew.map((c) => ({
          fee: Number(c.fee),
          currency: c.currency,
          isPaid: c.isPaid,
        })),
      }))}
      expenses={expenses.map((e) => ({
        id: e.id,
        shootId: e.shootId,
        shootTitle: e.shoot?.title ?? null,
        title: e.title,
        amount: Number(e.amount),
        currency: e.currency,
        isPaid: e.isPaid,
        date: e.date.toISOString(),
      }))}
      studioSettings={{
        businessName: settings?.businessName ?? "PhotoFlow Studio",
        ownerName: settings?.ownerName ?? null,
        address: settings?.address ?? null,
        taxId: settings?.taxId ?? null,
        iban: settings?.iban ?? null,
        bic: settings?.bic ?? null,
        email: settings?.email ?? null,
        phone: settings?.phone ?? null,
        isKleinunternehmer: settings?.isKleinunternehmer ?? true,
        nextInvoiceNumber: settings?.nextInvoiceNumber ?? 1,
        webhookSecret: settings?.webhookSecret ?? null,
        digestEnabled: settings?.digestEnabled ?? true,
        digestTime: settings?.digestTime ?? "08:00",
        digestTimezone: settings?.digestTimezone ?? "Europe/Berlin",
        shootReminderEnabled: settings?.shootReminderEnabled ?? true,
        shootReminderHoursBefore: settings?.shootReminderHoursBefore ?? 24,
      }}
    />
  );
}
