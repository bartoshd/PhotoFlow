import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getAdminSession } from "@/lib/server-auth";
import { uk } from "@/lib/i18n/uk";

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatIsoDate(d: Date | null | undefined): string {
  if (!d) return "";
  return d.toISOString().slice(0, 10);
}

export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const studioId = session.studioId;

  const scope = request.nextUrl.searchParams.get("scope") ?? "combined";

  const [shoots, expenses] = await Promise.all([
    scope === "expenses"
      ? Promise.resolve([])
      : db.shoot.findMany({
          where: { studioId },
          include: {
            client: true,
            expenses: true,
            crew: true,
          },
          orderBy: { startTime: "desc" },
        }),
    scope === "shoots"
      ? Promise.resolve([])
      : db.expense.findMany({
          where: { studioId },
          include: {
            shoot: {
              select: { title: true },
            },
          },
          orderBy: { date: "desc" },
        }),
  ]);

  const rows: string[] = [];

  if (scope === "shoots") {
    rows.push(
      [
        "ID",
        "Назва зйомки",
        "Тип",
        "Статус",
        "Клієнт",
        "Дата зйомки",
        "Дедлайн здачі",
        "Валюта",
        "Вартість",
        "Завдаток",
        "Завдаток сплачено",
        "Повністю сплачено",
        "Витрати (у валюті зйомки)",
        "Чистий прибуток",
      ]
        .map(escapeCsvCell)
        .join(",")
    );

    for (const shoot of shoots) {
      const sameCurrencyExpenses =
        shoot.expenses
          .filter((e) => e.currency === shoot.currency)
          .reduce((acc, e) => acc + Number(e.amount), 0) +
        shoot.crew
          .filter((c) => c.currency === shoot.currency)
          .reduce((acc, c) => acc + Number(c.fee), 0);
      const price = Number(shoot.price);
      const netProfit = price - sameCurrencyExpenses;

      rows.push(
        [
          shoot.id,
          shoot.title,
          shoot.shootType ?? "",
          uk.shoots.statuses[shoot.status],
          shoot.client.companyName
            ? `${shoot.client.name} (${shoot.client.companyName})`
            : shoot.client.name,
          formatIsoDate(shoot.startTime),
          formatIsoDate(shoot.deliveryDeadline),
          shoot.currency,
          price.toFixed(2),
          Number(shoot.deposit).toFixed(2),
          shoot.isDepositPaid ? "Так" : "Ні",
          shoot.isFullyPaid ? "Так" : "Ні",
          sameCurrencyExpenses.toFixed(2),
          netProfit.toFixed(2),
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }
  } else if (scope === "expenses") {
    rows.push(
      ["ID", "Дата", "Назва витрати", "Зйомка", "Сума", "Валюта", "Сплачено"]
        .map(escapeCsvCell)
        .join(",")
    );

    for (const exp of expenses) {
      rows.push(
        [
          exp.id,
          formatIsoDate(exp.date),
          exp.title,
          exp.shoot?.title ?? "Загальна витрата",
          Number(exp.amount).toFixed(2),
          exp.currency,
          exp.isPaid ? "Так" : "Ні",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }
  } else {
    rows.push(
      [
        "Тип запису",
        "Дата",
        "Назва",
        "Клієнт / Зйомка",
        "Статус",
        "Валюта",
        "Дохід (Вартість)",
        "Завдаток",
        "Витрати",
        "Чистий прибуток",
        "Сплачено",
      ]
        .map(escapeCsvCell)
        .join(",")
    );

    for (const shoot of shoots) {
      const sameCurrencyExpenses =
        shoot.expenses
          .filter((e) => e.currency === shoot.currency)
          .reduce((acc, e) => acc + Number(e.amount), 0) +
        shoot.crew
          .filter((c) => c.currency === shoot.currency)
          .reduce((acc, c) => acc + Number(c.fee), 0);
      const price = Number(shoot.price);
      const netProfit = price - sameCurrencyExpenses;

      rows.push(
        [
          "Зйомка",
          formatIsoDate(shoot.startTime),
          shoot.title,
          shoot.client.name,
          uk.shoots.statuses[shoot.status],
          shoot.currency,
          price.toFixed(2),
          Number(shoot.deposit).toFixed(2),
          sameCurrencyExpenses.toFixed(2),
          netProfit.toFixed(2),
          shoot.isFullyPaid ? "Так" : "Ні",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }

    for (const exp of expenses) {
      const amount = Number(exp.amount);
      rows.push(
        [
          "Витрата",
          formatIsoDate(exp.date),
          exp.title,
          exp.shoot?.title ?? "Загальна витрата",
          "—",
          exp.currency,
          "0.00",
          "0.00",
          amount.toFixed(2),
          (-amount).toFixed(2),
          exp.isPaid ? "Так" : "Ні",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }
  }

  const csvBody = "\uFEFF" + rows.join("\r\n");
  const today = new Date().toISOString().slice(0, 10);
  const filename = `photoflow-${scope}-${today}.csv`;

  return new NextResponse(csvBody, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
