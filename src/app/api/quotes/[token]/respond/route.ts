import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { notifyQuoteAccepted } from "@/lib/telegram";
import { quoteClientResponseSchema } from "@/lib/validations";

interface StoredQuoteItem {
  id: string;
  title: string;
  description?: string;
  price: number;
  isOptional: boolean;
  isSelected: boolean;
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const quote = await db.quote.findUnique({ where: { token } });

  if (!quote) {
    return NextResponse.json({ error: "Пропозицію не знайдено" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = quoteClientResponseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Некоректні дані" },
      { status: 400 }
    );
  }

  const storedItems = Array.isArray(quote.items)
    ? (quote.items as unknown as StoredQuoteItem[])
    : [];
  const selectedSet = new Set(parsed.data.selectedItemIds);

  const updatedItems: StoredQuoteItem[] = storedItems.map((item) => ({
    ...item,
    isSelected: !item.isOptional || selectedSet.has(item.id),
  }));

  const recalculatedTotal = updatedItems
    .filter((i) => i.isSelected)
    .reduce((sum, i) => sum + Number(i.price || 0), 0);

  const accepted = parsed.data.action === "ACCEPT";
  const nextStatus = accepted ? "ACCEPTED" : "DECLINED";

  await db.quote.update({
    where: { id: quote.id },
    data: {
      status: nextStatus,
      items: JSON.parse(JSON.stringify(updatedItems)),
      totalAmount: recalculatedTotal,
      acceptedAt: accepted ? new Date() : null,
      clientComment: parsed.data.clientComment ?? quote.clientComment,
    },
  });

  if (quote.leadId) {
    if (accepted) {
      await db.lead.updateMany({
        where: {
          id: quote.leadId,
          status: { in: ["NEW", "PRICE_SENT", "SCHEDULING"] },
        },
        data: {
          status: "AWAITING_DEPOSIT",
          estimatedPrice: recalculatedTotal,
          stageChangedAt: new Date(),
        },
      });
    }
    await db.clientActivity.create({
      data: {
        leadId: quote.leadId,
        clientId: quote.clientId,
        type: "MESSAGE",
        content: accepted
          ? `Клієнт підтвердив пропозицію «${quote.title}» на суму ${recalculatedTotal.toFixed(0)} ${quote.currency}`
          : `Клієнт відхилив пропозицію «${quote.title}»`,
      },
    });
  }

  await notifyQuoteAccepted({
    studioId: quote.studioId,
    quoteTitle: quote.title,
    clientName: quote.clientName,
    totalAmount: recalculatedTotal,
    currency: quote.currency,
    accepted,
    comment: parsed.data.clientComment,
  });

  return NextResponse.json({
    ok: true,
    status: nextStatus,
    totalAmount: recalculatedTotal,
  });
}
