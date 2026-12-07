import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { generateModelReleasePdf } from "@/lib/pdf";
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

  const [shoot, settings] = await Promise.all([
    db.shoot.findUnique({
      where: { id },
      include: { modelRelease: true },
    }),
    db.studioSettings.findUnique({ where: { id: "default" } }),
  ]);

  if (!shoot || !shoot.modelRelease) {
    return NextResponse.json(
      { error: "Model release not signed yet" },
      { status: 404 }
    );
  }

  const pdfBytes = await generateModelReleasePdf({
    shootTitle: shoot.title,
    shootDate: shoot.startTime,
    locationName: shoot.locationName,
    studioName: settings?.businessName ?? "PhotoFlow Studio",
    ownerName: settings?.ownerName ?? null,
    signerName: shoot.modelRelease.signerName,
    signerDocument: shoot.modelRelease.signerDocument,
    signatureDataUrl: shoot.modelRelease.signatureDataUrl,
    signedAt: shoot.modelRelease.signedAt,
  });

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="model-release-${shoot.id.slice(-6)}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
