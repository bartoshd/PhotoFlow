import { db } from "@/lib/db";
import { requireAdminSession } from "@/lib/server-auth";
import { FinancesWorkspace } from "@/components/finances/finances-workspace";

export const dynamic = "force-dynamic";

export default async function FinancesPage() {
  const session = await requireAdminSession();
  const studioId = session.studioId;

  const [shoots, expenses, certificates, settings] = await Promise.all([
    db.shoot.findMany({
      where: { studioId, status: { not: "CANCELLED" } },
      select: {
        id: true,
        title: true,
        startTime: true,
        price: true,
        deposit: true,
        isDepositPaid: true,
        isFullyPaid: true,
        isTfp: true,
        currency: true,
        invoiceNumber: true,
        invoiceIssuedAt: true,
        paymentDueDate: true,
        client: { select: { name: true } },
        crew: {
          select: { fee: true, currency: true, isPaid: true },
        },
        extras: {
          select: { amount: true, isPaid: true },
        },
        redeemedCertificates: {
          select: { id: true, code: true },
        },
      },
      orderBy: { startTime: "desc" },
    }),
    db.expense.findMany({
      where: { studioId },
      include: { shoot: { select: { title: true } } },
      orderBy: { date: "desc" },
    }),
    db.giftCertificate.findMany({
      where: { studioId },
      include: { redeemedShoot: { select: { title: true } } },
      orderBy: { createdAt: "desc" },
    }),
    db.studioSettings.findUnique({ where: { studioId } }),
  ]);

  return (
    <FinancesWorkspace
      shoots={shoots.map((s) => ({
        id: s.id,
        title: s.title,
        clientName: s.client.name,
        startTime: s.startTime.toISOString(),
        price: Number(s.price),
        deposit: Number(s.deposit),
        isDepositPaid: s.isDepositPaid,
        isFullyPaid: s.isFullyPaid,
        isTfp: s.isTfp,
        extrasTotal: s.extras.reduce((acc, e) => acc + Number(e.amount), 0),
        redeemedCertificateCode: s.redeemedCertificates[0]?.code ?? null,
        currency: s.currency,
        invoiceNumber: s.invoiceNumber,
        invoiceIssuedAt: s.invoiceIssuedAt ? s.invoiceIssuedAt.toISOString() : null,
        paymentDueDate: s.paymentDueDate ? s.paymentDueDate.toISOString() : null,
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
        payerType: e.payerType,
        date: e.date.toISOString(),
      }))}
      certificates={certificates.map((c) => ({
        id: c.id,
        code: c.code,
        buyerName: c.buyerName,
        recipientName: c.recipientName,
        serviceLabel: c.serviceLabel,
        amount: Number(c.amount),
        currency: c.currency,
        language: c.language,
        issuedAt: c.issuedAt.toISOString(),
        expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
        isPaid: c.isPaid,
        redeemedShootId: c.redeemedShootId,
        redeemedShootTitle: c.redeemedShoot?.title ?? null,
        redeemedAt: c.redeemedAt ? c.redeemedAt.toISOString() : null,
        notes: c.notes,
      }))}
      studioSettings={{
        businessName: settings?.businessName ?? "PhotoFlow Studio",
        ownerName: settings?.ownerName ?? null,
        address: settings?.address ?? null,
        taxId: settings?.taxId ?? null,
        iban: settings?.iban ?? null,
        bic: settings?.bic ?? null,
        invoiceLocale: settings?.invoiceLocale === "uk" ? "uk" : "de",
        paymentUrl: settings?.paymentUrl ?? null,
        email: settings?.email ?? null,
        phone: settings?.phone ?? null,
        isKleinunternehmer: settings?.isKleinunternehmer ?? true,
        fopGroup: settings?.fopGroup ?? "NONE",
        fopIncludeEsv: settings?.fopIncludeEsv ?? true,
        nextInvoiceNumber: settings?.nextInvoiceNumber ?? 1,
        webhookSecret: settings?.webhookSecret ?? null,
        digestEnabled: settings?.digestEnabled ?? true,
        digestTime: settings?.digestTime ?? "08:00",
        digestTimezone: settings?.digestTimezone ?? "Europe/Berlin",
        shootReminderEnabled: settings?.shootReminderEnabled ?? true,
        shootReminderHoursBefore: settings?.shootReminderHoursBefore ?? 24,
        logoUrl: settings?.logoUrl ?? null,
        brandColor:
          settings?.brandColor && settings.brandColor !== "#18181b"
            ? settings.brandColor
            : "#FF6600",
        monthlyGoal:
          settings?.monthlyGoal !== null && settings?.monthlyGoal !== undefined
            ? Number(settings.monthlyGoal)
            : null,
        monthlyGoalCurrency: settings?.monthlyGoalCurrency ?? "EUR",
      }}
    />
  );
}
