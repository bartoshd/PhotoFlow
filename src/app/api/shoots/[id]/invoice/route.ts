import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { generateInvoicePdf } from "@/lib/pdf";
import { getAdminSession } from "@/lib/server-auth";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  const shoot = await db.shoot.findFirst({
    where: { id, studioId: session.studioId },
    include: {
      client: true,
      extras: { orderBy: { createdAt: "asc" } },
      expenses: {
        where: { payerType: "CLIENT_COMPENSATED" },
        orderBy: { date: "asc" },
      },
    },
  });
  if (!shoot) {
    return NextResponse.json({ error: "Shoot not found" }, { status: 404 });
  }

  const { invoiceNumber, issueDate, paymentDueDate, studio } = await db.$transaction(async (tx) => {
    const settings = await tx.studioSettings.upsert({
      where: { studioId: shoot.studioId },
      create: { studioId: shoot.studioId },
      update: {},
    });

    const now = new Date();
    const dueDate = new Date(now.getTime() + 14 * 86_400_000);

    if (shoot.invoiceNumber) {
      const effectiveDue = shoot.paymentDueDate ?? dueDate;
      if (!shoot.invoiceIssuedAt) {
        await tx.shoot.update({
          where: { id: shoot.id },
          data: {
            invoiceIssuedAt: now,
            paymentDueDate: effectiveDue,
          },
        });
      }
      return {
        invoiceNumber: shoot.invoiceNumber,
        issueDate: shoot.invoiceIssuedAt ?? now,
        paymentDueDate: effectiveDue,
        studio: settings,
      };
    }

    const year = now.getFullYear();
    const generatedNumber = `INV-${year}-${String(settings.nextInvoiceNumber).padStart(4, "0")}`;

    await tx.shoot.update({
      where: { id: shoot.id },
      data: {
        invoiceNumber: generatedNumber,
        invoiceIssuedAt: now,
        paymentDueDate: shoot.paymentDueDate ?? dueDate,
      },
    });
    await tx.studioSettings.update({
      where: { studioId: shoot.studioId },
      data: { nextInvoiceNumber: { increment: 1 } },
    });

    return {
      invoiceNumber: generatedNumber,
      issueDate: now,
      paymentDueDate: shoot.paymentDueDate ?? dueDate,
      studio: settings,
    };
  });

  const langParam = request.nextUrl.searchParams.get("lang");
  const effectiveLocale: "de" | "uk" =
    langParam === "uk" || langParam === "de"
      ? langParam
      : studio.invoiceLocale === "uk"
        ? "uk"
        : "de";

  const pdfBytes = await generateInvoicePdf({
    invoiceNumber,
    issueDate,
    paymentDueDate,
    locale: effectiveLocale,
    shoot: {
      title: shoot.title,
      shootType: shoot.shootType,
      startTime: shoot.startTime,
      price: Number(shoot.price),
      deposit: Number(shoot.deposit),
      isDepositPaid: shoot.isDepositPaid,
      isFullyPaid: shoot.isFullyPaid,
      currency: shoot.currency,
    },
    extraItems: [
      ...shoot.extras.map((ex) => ({
        title: ex.title,
        amount: Number(ex.amount),
        kind: "EXTRA" as const,
      })),
      ...shoot.expenses
        .filter((e) => e.currency === shoot.currency)
        .map((e) => ({
          title: e.title,
          amount: Number(e.amount),
          kind: "EXPENSE" as const,
        })),
    ],
    client: {
      name: shoot.client.name,
      companyName: shoot.client.companyName,
      billingAddress: shoot.client.billingAddress,
      email: shoot.client.email,
    },
    studio: {
      businessName: studio.businessName,
      ownerName: studio.ownerName,
      address: studio.address,
      taxId: studio.taxId,
      iban: studio.iban,
      bic: studio.bic,
      bankName: studio.bankName,
      mfo: studio.mfo,
      fopGroupNote: studio.fopGroupNote,
      paymentUrl: studio.paymentUrl,
      email: studio.email,
      phone: studio.phone,
      isKleinunternehmer: studio.isKleinunternehmer,
      logoUrl: studio.logoUrl,
      brandColor: studio.brandColor,
      isDefaultStudio: shoot.studioId === "default",
    },
  });

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${invoiceNumber}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
