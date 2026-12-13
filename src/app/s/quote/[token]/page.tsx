import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import {
  ClientQuoteView,
  type PublicQuoteItem,
} from "@/components/magic/client-quote-view";

export const dynamic = "force-dynamic";

export default async function PublicQuotePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const quote = await db.quote.findUnique({ where: { token } });

  if (!quote) {
    notFound();
  }

  const settings = await db.studioSettings.findUnique({
    where: { studioId: quote.studioId },
  });

  let effectiveStatus = quote.status;
  if (quote.status === "SENT") {
    await db.quote.update({
      where: { id: quote.id },
      data: {
        status: "VIEWED",
        viewedAt: quote.viewedAt ?? new Date(),
      },
    });
    effectiveStatus = "VIEWED";
  }

  const items = Array.isArray(quote.items)
    ? (quote.items as unknown as PublicQuoteItem[])
    : [];

  return (
    <main className="min-h-screen bg-background text-foreground">
      <ClientQuoteView
        token={quote.token}
        title={quote.title}
        clientName={quote.clientName}
        initialStatus={effectiveStatus}
        currency={quote.currency}
        depositPercent={quote.depositPercent}
        validUntil={quote.validUntil ? quote.validUntil.toISOString() : null}
        notes={quote.notes}
        initialItems={items}
        initialComment={quote.clientComment}
        studio={{
          businessName: settings?.businessName ?? "PhotoFlow Studio",
          email: settings?.email ?? null,
          phone: settings?.phone ?? null,
          iban: settings?.iban ?? null,
          logoUrl: settings?.logoUrl ?? null,
          brandColor: settings?.brandColor ?? "#FF6600",
        }}
      />
    </main>
  );
}
