import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { generateInvoicePdf } from "@/lib/pdf";
import { isAuthenticatedAdmin } from "@/lib/server-auth";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const isAuth = await isAuthenticatedAdmin();
  if (!isAuth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  const shoot = await db.shoot.findUnique({
    where: { id },
    include: { client: true },
  });
  if (!shoot) {
    return NextResponse.json({ error: "Shoot not found" }, { status: 404 });
  }

  const { invoiceNumber, studio } = await db.$transaction(async (tx) => {
    const settings = await tx.studioSettings.upsert({
      where: { id: "default" },
      create: { id: "default" },
      update: {},
    });

    if (shoot.invoiceNumber) {
      return { invoiceNumber: shoot.invoiceNumber, studio: settings };
    }

    const year = new Date().getFullYear();
    const generatedNumber = `INV-${year}-${String(settings.nextInvoiceNumber).padStart(4, "0")}`;

    await tx.shoot.update({
      where: { id: shoot.id },
      data: { invoiceNumber: generatedNumber },
    });
    await tx.studioSettings.update({
      where: { id: "default" },
      data: { nextInvoiceNumber: { increment: 1 } },
    });

    return { invoiceNumber: generatedNumber, studio: settings };
  });

  const pdfBytes = await generateInvoicePdf({
    invoiceNumber,
    issueDate: new Date(),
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
      email: studio.email,
      phone: studio.phone,
      isKleinunternehmer: studio.isKleinunternehmer,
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
