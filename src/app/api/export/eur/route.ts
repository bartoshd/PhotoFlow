import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { buildEurWorkbookBuffer, type EurExpenseRow } from "@/lib/eur-excel";
import { getAdminSession } from "@/lib/server-auth";

export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const studioId = session.studioId;

  const yearParam = Number(request.nextUrl.searchParams.get("year"));
  const year =
    Number.isInteger(yearParam) && yearParam >= 2020 && yearParam <= 2100
      ? yearParam
      : new Date().getFullYear();

  const yearStart = new Date(year, 0, 1, 0, 0, 0, 0);
  const yearEnd = new Date(year, 11, 31, 23, 59, 59, 999);

  const [shoots, expenses, crewAssignments, settings] = await Promise.all([
    db.shoot.findMany({
      where: {
        studioId,
        status: { not: "CANCELLED" },
        startTime: { gte: yearStart, lte: yearEnd },
      },
      include: {
        client: { select: { name: true, companyName: true } },
      },
      orderBy: { startTime: "asc" },
    }),
    db.expense.findMany({
      where: {
        studioId,
        date: { gte: yearStart, lte: yearEnd },
      },
      include: {
        shoot: { select: { title: true } },
      },
      orderBy: { date: "asc" },
    }),
    db.shootContractor.findMany({
      where: {
        fee: { gt: 0 },
        shoot: {
          studioId,
          status: { not: "CANCELLED" },
          startTime: { gte: yearStart, lte: yearEnd },
        },
      },
      include: {
        contractor: { select: { name: true } },
        shoot: { select: { title: true, startTime: true } },
      },
    }),
    db.studioSettings.findUnique({ where: { studioId } }),
  ]);

  const combinedExpenses: EurExpenseRow[] = [
    ...expenses.map((e) => ({
      date: e.date,
      title: e.title,
      shootTitle: e.shoot?.title ?? null,
      amount: Number(e.amount),
      currency: e.currency,
      isPaid: e.isPaid,
      kind: "EXPENSE" as const,
    })),
    ...crewAssignments.map((c) => ({
      date: c.shoot.startTime,
      title: `${c.contractor.name} (${c.role})`,
      shootTitle: c.shoot.title,
      amount: Number(c.fee),
      currency: c.currency,
      isPaid: c.isPaid,
      kind: "CREW" as const,
    })),
  ].sort((a, b) => a.date.getTime() - b.date.getTime());

  const buffer = await buildEurWorkbookBuffer({
    year,
    studio: {
      businessName: settings?.businessName ?? "PhotoFlow Studio",
      ownerName: settings?.ownerName ?? null,
      taxId: settings?.taxId ?? null,
      iban: settings?.iban ?? null,
      isKleinunternehmer: settings?.isKleinunternehmer ?? true,
    },
    shoots: shoots.map((s) => ({
      date: s.startTime,
      invoiceNumber: s.invoiceNumber,
      invoiceIssuedAt: s.invoiceIssuedAt,
      clientName: s.client.name,
      companyName: s.client.companyName,
      title: s.title,
      shootType: s.shootType,
      price: Number(s.price),
      deposit: Number(s.deposit),
      isDepositPaid: s.isDepositPaid,
      isFullyPaid: s.isFullyPaid,
      currency: s.currency,
    })),
    expenses: combinedExpenses,
  });

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="photoflow-EUR-${year}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
