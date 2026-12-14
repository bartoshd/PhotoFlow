import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { generateGiftCertificatePdf } from "@/lib/pdf";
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
  const [cert, studio] = await Promise.all([
    db.giftCertificate.findFirst({
      where: { id, studioId: session.studioId },
    }),
    db.studioSettings.findUnique({
      where: { studioId: session.studioId },
    }),
  ]);

  if (!cert) {
    return NextResponse.json({ error: "Certificate not found" }, { status: 404 });
  }

  const langParam = request.nextUrl.searchParams.get("lang");
  const effectiveLang: "uk" | "de" | "en" =
    langParam === "uk" || langParam === "de" || langParam === "en"
      ? langParam
      : cert.language === "de" || cert.language === "en"
        ? cert.language
        : "uk";

  const pdfBytes = await generateGiftCertificatePdf({
    code: cert.code,
    language: effectiveLang,
    buyerName: cert.buyerName,
    recipientName: cert.recipientName,
    serviceLabel: cert.serviceLabel,
    amount: Number(cert.amount),
    currency: cert.currency,
    issuedAt: cert.issuedAt,
    expiresAt: cert.expiresAt,
    notes: cert.notes,
    publicUrl: `${request.nextUrl.origin}/s/certificate/${cert.id}`,
    studio: {
      businessName: studio?.businessName ?? "PhotoFlow Studio",
      ownerName: studio?.ownerName ?? null,
      email: studio?.email ?? null,
      phone: studio?.phone ?? null,
      address: studio?.address ?? null,
      logoUrl: studio?.logoUrl ?? null,
      brandColor: studio?.brandColor ?? "#FF6600",
      isDefaultStudio: session.studioId === "default",
    },
  });

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${cert.code}-${effectiveLang.toUpperCase()}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
