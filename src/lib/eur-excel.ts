import ExcelJS from "exceljs";
import type { Currency } from "@prisma/client";

function sanitizeCell(value: string | null | undefined): string {
  if (!value) return "";
  if (/^[=+\-@]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

export interface EurShootRow {
  date: Date;
  invoiceNumber: string | null;
  invoiceIssuedAt: Date | null;
  clientName: string;
  companyName: string | null;
  title: string;
  shootType: string | null;
  price: number;
  deposit: number;
  isDepositPaid: boolean;
  isFullyPaid: boolean;
  currency: Currency;
}

export interface EurExpenseRow {
  date: Date;
  title: string;
  shootTitle: string | null;
  amount: number;
  currency: Currency;
  isPaid: boolean;
  kind: "EXPENSE" | "CREW";
}

export interface EurExportInput {
  year: number;
  studio: {
    businessName: string;
    ownerName: string | null;
    taxId: string | null;
    iban: string | null;
    isKleinunternehmer: boolean;
  };
  shoots: EurShootRow[];
  expenses: EurExpenseRow[];
}

const CURRENCIES: Currency[] = ["EUR", "UAH", "USD"];

function receivedAmountForShoot(s: EurShootRow): number {
  if (s.isFullyPaid) return s.price;
  if (s.isDepositPaid) return s.deposit;
  return 0;
}

export async function buildEurWorkbookBuffer(
  input: EurExportInput
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "PhotoFlow";
  wb.created = new Date();

  const summary = wb.addWorksheet("EÜR Зведення");
  summary.columns = [
    { header: "Показник", key: "label", width: 38 },
    { header: "EUR", key: "EUR", width: 16 },
    { header: "UAH", key: "UAH", width: 16 },
    { header: "USD", key: "USD", width: 16 },
  ];

  const paidIncome: Record<Currency, number> = { EUR: 0, UAH: 0, USD: 0 };
  const contractedTotal: Record<Currency, number> = { EUR: 0, UAH: 0, USD: 0 };
  const outstanding: Record<Currency, number> = { EUR: 0, UAH: 0, USD: 0 };
  const paidExpenses: Record<Currency, number> = { EUR: 0, UAH: 0, USD: 0 };
  const allExpenses: Record<Currency, number> = { EUR: 0, UAH: 0, USD: 0 };

  for (const s of input.shoots) {
    const rec = receivedAmountForShoot(s);
    paidIncome[s.currency] += rec;
    contractedTotal[s.currency] += s.price;
    outstanding[s.currency] += Math.max(0, s.price - rec);
  }

  for (const e of input.expenses) {
    allExpenses[e.currency] += e.amount;
    if (e.isPaid) {
      paidExpenses[e.currency] += e.amount;
    }
  }

  summary.addRow({
    label: `Студія: ${sanitizeCell(input.studio.businessName)} (${input.year})`,
    EUR: "",
    UAH: "",
    USD: "",
  });
  summary.addRow({
    label: `Steuernummer / ID: ${sanitizeCell(input.studio.taxId) || "—"}`,
    EUR: "",
    UAH: "",
    USD: "",
  });
  summary.addRow({
    label: input.studio.isKleinunternehmer
      ? "Податковий режим: Kleinunternehmerregelung (§ 19 UStG, без ПДВ)"
      : "Податковий режим: Звичайне оподаткування",
    EUR: "",
    UAH: "",
    USD: "",
  });
  summary.addRow({ label: "", EUR: "", UAH: "", USD: "" });

  const headerRow = summary.getRow(1);
  headerRow.font = { bold: true };

  summary.addRow({
    label: "Einnahmen (Фактично отримані оплати)",
    EUR: Number(paidIncome.EUR.toFixed(2)),
    UAH: Number(paidIncome.UAH.toFixed(2)),
    USD: Number(paidIncome.USD.toFixed(2)),
  });
  summary.addRow({
    label: "Ausgaben (Фактично оплачені витрати + команда)",
    EUR: Number(paidExpenses.EUR.toFixed(2)),
    UAH: Number(paidExpenses.UAH.toFixed(2)),
    USD: Number(paidExpenses.USD.toFixed(2)),
  });

  const profitRow = summary.addRow({
    label: "Gewinn / Чистий результат (касовий метод EÜR)",
    EUR: Number((paidIncome.EUR - paidExpenses.EUR).toFixed(2)),
    UAH: Number((paidIncome.UAH - paidExpenses.UAH).toFixed(2)),
    USD: Number((paidIncome.USD - paidExpenses.USD).toFixed(2)),
  });
  profitRow.font = { bold: true };

  summary.addRow({ label: "", EUR: "", UAH: "", USD: "" });
  summary.addRow({
    label: "Загалом за контрактами (включно з неоплаченими)",
    EUR: Number(contractedTotal.EUR.toFixed(2)),
    UAH: Number(contractedTotal.UAH.toFixed(2)),
    USD: Number(contractedTotal.USD.toFixed(2)),
  });
  summary.addRow({
    label: "Очікується до оплати від клієнтів (залишки)",
    EUR: Number(outstanding.EUR.toFixed(2)),
    UAH: Number(outstanding.UAH.toFixed(2)),
    USD: Number(outstanding.USD.toFixed(2)),
  });
  summary.addRow({
    label: "Усі витрати (включно з неоплаченими)",
    EUR: Number(allExpenses.EUR.toFixed(2)),
    UAH: Number(allExpenses.UAH.toFixed(2)),
    USD: Number(allExpenses.USD.toFixed(2)),
  });

  for (const col of CURRENCIES) {
    summary.getColumn(col).numFmt = "#,##0.00";
  }

  // Sheet 2: Einnahmen
  const incSheet = wb.addWorksheet("Einnahmen (Доходи)");
  incSheet.columns = [
    { header: "Дата зйомки", key: "date", width: 14 },
    { header: "№ Інвойсу", key: "invoice", width: 16 },
    { header: "Дата інвойсу", key: "issued", width: 14 },
    { header: "Клієнт / Компанія", key: "client", width: 28 },
    { header: "Послуга / Зйомка", key: "title", width: 32 },
    { header: "Ціна", key: "price", width: 13 },
    { header: "Завдаток", key: "deposit", width: 13 },
    { header: "Отримано (каса)", key: "received", width: 16 },
    { header: "Залишок", key: "balance", width: 13 },
    { header: "Валюта", key: "currency", width: 10 },
    { header: "Статус оплати", key: "status", width: 20 },
  ];
  incSheet.getRow(1).font = { bold: true };

  for (const s of input.shoots) {
    const rec = receivedAmountForShoot(s);
    const bal = Math.max(0, s.price - rec);
    incSheet.addRow({
      date: s.date.toISOString().slice(0, 10),
      invoice: sanitizeCell(s.invoiceNumber) || "—",
      issued: s.invoiceIssuedAt ? s.invoiceIssuedAt.toISOString().slice(0, 10) : "—",
      client: sanitizeCell(
        s.companyName ? `${s.clientName} (${s.companyName})` : s.clientName
      ),
      title: sanitizeCell(s.title),
      price: Number(s.price.toFixed(2)),
      deposit: Number(s.deposit.toFixed(2)),
      received: Number(rec.toFixed(2)),
      balance: Number(bal.toFixed(2)),
      currency: s.currency,
      status: s.isFullyPaid
        ? "Оплачено повністю"
        : s.isDepositPaid
          ? "Оплачено завдаток"
          : "Не оплачено",
    });
  }

  // Sheet 3: Ausgaben
  const expSheet = wb.addWorksheet("Ausgaben (Витрати)");
  expSheet.columns = [
    { header: "Дата", key: "date", width: 14 },
    { header: "Тип", key: "kind", width: 16 },
    { header: "Стаття витрати", key: "title", width: 34 },
    { header: "Проєкт / Зйомка", key: "shoot", width: 28 },
    { header: "Сума", key: "amount", width: 14 },
    { header: "Валюта", key: "currency", width: 10 },
    { header: "Оплачено", key: "paid", width: 14 },
  ];
  expSheet.getRow(1).font = { bold: true };

  for (const e of input.expenses) {
    expSheet.addRow({
      date: e.date.toISOString().slice(0, 10),
      kind: e.kind === "CREW" ? "Гонорар команди" : "Витрата",
      title: sanitizeCell(e.title),
      shoot: sanitizeCell(e.shootTitle) || "Загальна студійна",
      amount: Number(e.amount.toFixed(2)),
      currency: e.currency,
      paid: e.isPaid ? "Так" : "Ні",
    });
  }

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}
