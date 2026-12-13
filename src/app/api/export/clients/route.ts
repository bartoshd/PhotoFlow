import { NextResponse, type NextRequest } from "next/server";
import type { Currency } from "@prisma/client";
import { db } from "@/lib/db";
import {
  buildClientsWorkbookBuffer,
  type ClientExportRow,
} from "@/lib/clients-excel";
import { getAdminSession } from "@/lib/server-auth";
import { formatMoney } from "@/lib/utils";

export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isTemplate = request.nextUrl.searchParams.get("template") === "1";

  if (isTemplate) {
    const sampleRows: ClientExportRow[] = [
      {
        type: "INDIVIDUAL",
        name: "Олена Коваленко",
        companyName: null,
        billingAddress: null,
        email: "olena@example.com",
        phone: "+380671234567",
        telegram: "@olena_k",
        instagram: "@olena.photo",
        facebook: "https://facebook.com/olena.photo",
        notes: "Портретна зйомка у вихідні",
      },
      {
        type: "COMPANY",
        name: "Максим Бондар",
        companyName: "Studio Brand GmbH",
        billingAddress: "вул. Січових Стрільців 10, Київ",
        email: "finance@studiobrand.example",
        phone: "+491701234567",
        telegram: "@mbondar",
        instagram: "@studiobrand",
        facebook: null,
        notes: "B2B клієнт, потрібен рахунок-фактура",
      },
    ];

    const buffer = await buildClientsWorkbookBuffer(sampleRows, {
      includeStats: false,
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="photoflow-clients-template.xlsx"',
        "Cache-Control": "no-store",
      },
    });
  }

  const clients = await db.client.findMany({
    where: { studioId: session.studioId },
    include: {
      shoots: {
        where: { status: { not: "CANCELLED" } },
        select: { price: true, currency: true },
      },
    },
    orderBy: { name: "asc" },
  });

  const exportRows: ClientExportRow[] = clients.map((c) => {
    const ltvByCurrency: Partial<Record<Currency, number>> = {};
    for (const s of c.shoots) {
      ltvByCurrency[s.currency] =
        (ltvByCurrency[s.currency] ?? 0) + Number(s.price);
    }
    const entries = (Object.entries(ltvByCurrency) as [Currency, number][]).filter(
      ([, amt]) => amt > 0
    );
    const ltvSummary =
      entries.length === 0
        ? "0 €"
        : entries.map(([cur, amt]) => formatMoney(amt, cur)).join(" + ");

    return {
      type: c.type,
      name: c.name,
      companyName: c.companyName,
      billingAddress: c.billingAddress,
      email: c.email,
      phone: c.phone,
      telegram: c.telegram,
      instagram: c.instagram,
      facebook: c.facebook,
      language: c.language,
      tags: c.tags,
      notes: c.notes,
      shootsCount: c.shoots.length,
      ltvSummary,
    };
  });

  const buffer = await buildClientsWorkbookBuffer(exportRows, {
    includeStats: true,
  });
  const today = new Date().toISOString().slice(0, 10);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="photoflow-clients-${today}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
