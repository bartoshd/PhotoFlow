"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import type { Currency } from "@prisma/client";
import {
  AlertTriangle,
  BarChart3,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  FileSpreadsheet,
  FileText,
  Gift,
  Plus,
  Receipt,
  Settings,
  Trash2,
  TrendingDown,
  TrendingUp,
  UsersRound,
  Wallet,
} from "lucide-react";
import {
  createExpenseAction,
  deleteExpenseAction,
  toggleExpensePaidAction,
  updateShootPaymentStatusAction,
} from "@/app/actions/shoots";
import {
  GiftCertificatesTab,
  TaxComplianceCards,
  type GiftCertificateRow,
} from "@/components/finances/finances-pro-panels";
import { ExportCsvButton } from "@/components/shared/export-csv-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { uk } from "@/lib/i18n/uk";
import {
  calculateFopTaxReserve,
  calculateKleinunternehmerProgress,
} from "@/lib/tax-calculator";
import { cn, formatDateUk, formatMoney, toDateInputValue } from "@/lib/utils";

export interface FinanceShootRow {
  id: string;
  title: string;
  clientName: string;
  startTime: string;
  price: number;
  deposit: number;
  isDepositPaid: boolean;
  isFullyPaid: boolean;
  isTfp?: boolean;
  extrasTotal?: number;
  redeemedCertificateCode?: string | null;
  currency: Currency;
  invoiceNumber: string | null;
  invoiceIssuedAt: string | null;
  paymentDueDate: string | null;
  crewFees: { fee: number; currency: Currency; isPaid: boolean }[];
}

export interface FinanceExpenseRow {
  id: string;
  shootId: string | null;
  shootTitle: string | null;
  title: string;
  amount: number;
  currency: Currency;
  isPaid: boolean;
  payerType?: string;
  date: string;
}

export interface StudioSettingsValues {
  businessName: string;
  ownerName: string | null;
  address: string | null;
  taxId: string | null;
  iban: string | null;
  bic: string | null;
  invoiceLocale?: "de" | "uk";
  paymentUrl?: string | null;
  email: string | null;
  phone: string | null;
  isKleinunternehmer: boolean;
  fopGroup?: string;
  fopIncludeEsv?: boolean;
  nextInvoiceNumber: number;
  webhookSecret: string | null;
  digestEnabled: boolean;
  digestTime: string;
  digestTimezone: string;
  shootReminderEnabled: boolean;
  shootReminderHoursBefore: number;
  logoUrl: string | null;
  brandColor: string;
  monthlyGoal: number | null;
  monthlyGoalCurrency: Currency;
}

const CURRENCIES: Currency[] = ["EUR", "UAH", "USD"];

function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function FinancesWorkspace({
  shoots,
  expenses,
  certificates = [],
  studioSettings,
}: {
  shoots: FinanceShootRow[];
  expenses: FinanceExpenseRow[];
  certificates?: GiftCertificateRow[];
  studioSettings: StudioSettingsValues;
}) {
  const currentMonth = new Date().toISOString().slice(0, 7);
  const [period, setPeriod] = useState<string>(currentMonth);
  const [onlyGeneral, setOnlyGeneral] = useState(false);
  const [expCurrency, setExpCurrency] = useState<Currency>("EUR");
  const [chartCurrency, setChartCurrency] = useState<Currency>("EUR");
  const [eurYear, setEurYear] = useState<string>(String(new Date().getFullYear()));
  const [invoiceFilter, setInvoiceFilter] = useState<
    "ALL" | "UNPAID" | "OVERDUE" | "PAID"
  >("UNPAID");
  const [reminderLang, setReminderLang] = useState<"UK" | "DE" | "EN">("UK");
  const [copiedReminderId, setCopiedReminderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const availableYears = useMemo(() => {
    const set = new Set<number>([new Date().getFullYear()]);
    for (const s of shoots) set.add(new Date(s.startTime).getFullYear());
    for (const e of expenses) set.add(new Date(e.date).getFullYear());
    return Array.from(set).sort((a, b) => b - a);
  }, [shoots, expenses]);

  const receivables = useMemo(() => {
    const nowMs = Date.now();
    const outstandingByCur: Record<Currency, number> = { EUR: 0, UAH: 0, USD: 0 };
    let unpaidCount = 0;
    let overdueCount = 0;

    for (const s of shoots) {
      if (s.isTfp) continue;
      const effectiveTotal = s.price + (s.extrasTotal ?? 0);
      const paid = s.isFullyPaid ? effectiveTotal : s.isDepositPaid ? s.deposit : 0;
      const due = Math.max(0, effectiveTotal - paid);
      if (!s.isFullyPaid && due > 0) {
        outstandingByCur[s.currency] += due;
        unpaidCount += 1;
        if (s.paymentDueDate && new Date(s.paymentDueDate).getTime() < nowMs) {
          overdueCount += 1;
        }
      }
    }
    const activeCurs = CURRENCIES.filter((c) => outstandingByCur[c] > 0);
    return {
      outstandingByCur,
      currencies: activeCurs.length > 0 ? activeCurs : (["EUR"] as Currency[]),
      unpaidCount,
      overdueCount,
    };
  }, [shoots]);

  const filteredInvoiceShoots = useMemo(() => {
    const nowMs = Date.now();
    return shoots.filter((s) => {
      const paid = s.isFullyPaid ? s.price : s.isDepositPaid ? s.deposit : 0;
      const due = Math.max(0, s.price - paid);
      const isOverdue =
        !s.isFullyPaid &&
        due > 0 &&
        Boolean(s.paymentDueDate) &&
        new Date(s.paymentDueDate!).getTime() < nowMs;

      if (invoiceFilter === "UNPAID") return !s.isFullyPaid && s.price > 0;
      if (invoiceFilter === "OVERDUE") return isOverdue;
      if (invoiceFilter === "PAID") return s.isFullyPaid;
      return true;
    });
  }, [shoots, invoiceFilter]);

  async function handleCopyPaymentReminder(s: FinanceShootRow) {
    const paid = s.isFullyPaid ? s.price : s.isDepositPaid ? s.deposit : 0;
    const balance = Math.max(0, s.price - paid);
    const amountStr = formatMoney(balance, s.currency);
    const invPart = s.invoiceNumber ? ` (${s.invoiceNumber})` : "";
    const ibanLine = studioSettings.iban
      ? `\nIBAN: ${studioSettings.iban}${studioSettings.bic ? ` | BIC: ${studioSettings.bic}` : ""}`
      : "";

    let text = "";
    if (reminderLang === "DE") {
      text = `Hallo ${s.clientName}, vielen Dank für das Shooting "${s.title}"! Hier ist eine kurze Erinnerung zur offenen Zahlung${invPart} in Höhe von ${amountStr}.${ibanLine}\nVielen Dank und liebe Grüße, ${studioSettings.businessName}`;
    } else if (reminderLang === "EN") {
      text = `Hi ${s.clientName}, thank you for the "${s.title}" shoot! Just a friendly reminder about the remaining payment${invPart} of ${amountStr}.${ibanLine}\nBest regards, ${studioSettings.businessName}`;
    } else {
      text = `Привіт, ${s.clientName}! Нагадування щодо оплати за зйомку «${s.title}»${invPart}: до сплати ${amountStr}.${ibanLine}\nДякую! ${studioSettings.businessName}`;
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopiedReminderId(s.id);
      setTimeout(() => setCopiedReminderId(null), 2000);
    } catch {
      // ignore
    }
  }

  const monthlySeries = useMemo(() => {
    const now = new Date();
    const months: { key: string; label: string; revenue: number; costs: number }[] = [];
    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = new Intl.DateTimeFormat("uk-UA", { month: "short" }).format(d);
      months.push({ key, label, revenue: 0, costs: 0 });
    }
    const byKey = new Map(months.map((m) => [m.key, m]));

    for (const s of shoots) {
      const bucket = byKey.get(monthKey(s.startTime));
      if (!bucket) continue;
      if (s.currency === chartCurrency) bucket.revenue += s.price;
      for (const c of s.crewFees) {
        if (c.currency === chartCurrency) bucket.costs += c.fee;
      }
    }
    for (const e of expenses) {
      const bucket = byKey.get(monthKey(e.date));
      if (!bucket) continue;
      if (e.currency === chartCurrency) bucket.costs += e.amount;
    }

    const maxVal = Math.max(
      1,
      ...months.map((m) => Math.max(m.revenue, m.costs))
    );
    return { months, maxVal };
  }, [shoots, expenses, chartCurrency]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>([currentMonth]);
    for (const s of shoots) set.add(monthKey(s.startTime));
    for (const e of expenses) set.add(monthKey(e.date));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [shoots, expenses, currentMonth]);

  const periodShoots = useMemo(
    () =>
      period === "ALL"
        ? shoots
        : shoots.filter((s) => monthKey(s.startTime) === period),
    [shoots, period]
  );

  const periodExpenses = useMemo(() => {
    const byPeriod =
      period === "ALL"
        ? expenses
        : expenses.filter((e) => monthKey(e.date) === period);
    return onlyGeneral ? byPeriod.filter((e) => !e.shootId) : byPeriod;
  }, [expenses, period, onlyGeneral]);

  const totals = useMemo(() => {
    const rev: Record<Currency, number> = { EUR: 0, UAH: 0, USD: 0 };
    const exp: Record<Currency, number> = { EUR: 0, UAH: 0, USD: 0 };
    const crew: Record<Currency, number> = { EUR: 0, UAH: 0, USD: 0 };

    for (const s of periodShoots) {
      if (!s.isTfp && !s.redeemedCertificateCode) {
        rev[s.currency] += s.price + (s.extrasTotal ?? 0);
      }
      for (const c of s.crewFees) {
        crew[c.currency] += c.fee;
      }
    }

    const periodCerts =
      period === "ALL"
        ? certificates.filter((c) => c.isPaid)
        : certificates.filter((c) => c.isPaid && monthKey(c.issuedAt) === period);
    for (const cert of periodCerts) {
      rev[cert.currency] += cert.amount;
    }

    const allPeriodExpenses =
      period === "ALL"
        ? expenses
        : expenses.filter((e) => monthKey(e.date) === period);
    for (const e of allPeriodExpenses) {
      exp[e.currency] += e.amount;
    }

    const active = CURRENCIES.filter(
      (c) => rev[c] > 0 || exp[c] > 0 || crew[c] > 0
    );
    return {
      rev,
      exp,
      crew,
      currencies: active.length > 0 ? active : (["EUR"] as Currency[]),
    };
  }, [periodShoots, expenses, certificates, period]);

  const fopEstimate = useMemo(
    () =>
      calculateFopTaxReserve({
        group: studioSettings.fopGroup,
        includeEsv: studioSettings.fopIncludeEsv ?? true,
        monthlyIncomeUah: totals.rev.UAH,
      }),
    [studioSettings.fopGroup, studioSettings.fopIncludeEsv, totals.rev.UAH]
  );

  const kleinunternehmerProgress = useMemo(() => {
    if (!studioSettings.isKleinunternehmer || studioSettings.invoiceLocale === "uk") {
      return null;
    }
    const yearNum = Number(eurYear) || new Date().getFullYear();
    const yearEurShoots = shoots
      .filter(
        (s) =>
          !s.isTfp &&
          !s.redeemedCertificateCode &&
          s.currency === "EUR" &&
          new Date(s.startTime).getFullYear() === yearNum
      )
      .reduce((sum, s) => sum + s.price + (s.extrasTotal ?? 0), 0);
    const yearEurCerts = certificates
      .filter(
        (c) =>
          c.isPaid &&
          c.currency === "EUR" &&
          new Date(c.issuedAt).getFullYear() === yearNum
      )
      .reduce((sum, c) => sum + c.amount, 0);
    return calculateKleinunternehmerProgress(
      yearNum,
      yearEurShoots + yearEurCerts
    );
  }, [
    studioSettings.isKleinunternehmer,
    studioSettings.invoiceLocale,
    eurYear,
    shoots,
    certificates,
  ]);

  function handleAddGeneralExpense(formData: FormData) {
    setError(null);
    formData.set("currency", expCurrency);
    startTransition(async () => {
      const res = await createExpenseAction(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      const form = document.getElementById(
        "general-expense-form"
      ) as HTMLFormElement | null;
      form?.reset();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-light tracking-[-0.02em] sm:text-3xl">
            {uk.financesPage.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {uk.financesPage.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Весь час</SelectItem>
              {availableMonths.map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="flex items-center gap-1.5 rounded-lg border bg-card px-2 py-1">
            <select
              value={eurYear}
              onChange={(e) => setEurYear(e.target.value)}
              aria-label="Рік для EÜR експорту"
              className="bg-transparent text-xs font-medium focus:outline-none"
            >
              {availableYears.map((y) => (
                <option key={y} value={String(y)} className="bg-background text-foreground">
                  {y}
                </option>
              ))}
            </select>
            <Button asChild size="sm" variant="ghost" className="h-7 gap-1.5 px-2 text-xs">
              <a href={`/api/export/eur?year=${eurYear}`} download>
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                <span>EÜR (.xlsx)</span>
              </a>
            </Button>
          </div>

          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link href="/settings">
              <Settings className="h-4 w-4" />
              <span>Налаштування</span>
            </Link>
          </Button>
          <ExportCsvButton scope="combined" label={uk.dashboard.exportCsv} />
        </div>
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview" className="gap-1.5">
            <BarChart3 className="h-4 w-4" />
            <span>Огляд і витрати</span>
          </TabsTrigger>
          <TabsTrigger value="invoices" className="gap-1.5">
            <Receipt className="h-4 w-4" />
            <span>Оплати та інвойси</span>
            {receivables.unpaidCount > 0 ? (
              <Badge variant="secondary" className="ml-0.5 h-5 px-1.5 text-[10px]">
                {receivables.unpaidCount}
              </Badge>
            ) : null}
          </TabsTrigger>
          <TabsTrigger value="certificates" className="gap-1.5">
            <Gift className="h-4 w-4" />
            <span>Сертифікати</span>
            {certificates.length > 0 ? (
              <Badge variant="secondary" className="ml-0.5 h-5 px-1.5 text-[10px]">
                {certificates.length}
              </Badge>
            ) : null}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">

      <TaxComplianceCards
        fopEstimate={fopEstimate}
        kleinunternehmer={kleinunternehmerProgress}
      />

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Дохід ({periodShoots.length} зйомок)
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent className="space-y-1">
            {totals.currencies.map((cur) => (
              <div key={cur} className="font-mono text-2xl font-bold">
                {formatMoney(totals.rev[cur], cur)}
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Витрати (проєкти + студія)
            </CardTitle>
            <TrendingDown className="h-4 w-4 text-rose-600" />
          </CardHeader>
          <CardContent className="space-y-1">
            {totals.currencies.map((cur) => (
              <div key={cur} className="font-mono text-2xl font-bold">
                {formatMoney(totals.exp[cur], cur)}
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {uk.shoots.finances.crewFees}
            </CardTitle>
            <UsersRound className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent className="space-y-1">
            {totals.currencies.map((cur) => (
              <div key={cur} className="font-mono text-2xl font-bold">
                {formatMoney(totals.crew[cur], cur)}
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {uk.shoots.finances.netProfit}
            </CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-1">
            {totals.currencies.map((cur) => {
              const net = totals.rev[cur] - totals.exp[cur] - totals.crew[cur];
              return (
                <div
                  key={cur}
                  className={cn(
                    "font-mono text-2xl font-bold",
                    net > 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : net < 0
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-foreground"
                  )}
                >
                  {formatMoney(net, cur)}
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* 6-Month Cashflow Chart */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
            <CardTitle className="text-base">
              Динаміка за 6 місяців ({chartCurrency})
            </CardTitle>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                Дохід
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-rose-500" />
                Витрати + команда
              </span>
            </div>
            <div className="flex rounded-md border bg-muted/40 p-0.5">
              {CURRENCIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setChartCurrency(c)}
                  className={cn(
                    "rounded px-2 py-0.5 text-[11px] font-medium transition-colors",
                    chartCurrency === c
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-6 gap-2 sm:gap-4">
            {monthlySeries.months.map((m) => {
              const revPct = Math.round((m.revenue / monthlySeries.maxVal) * 100);
              const costPct = Math.round((m.costs / monthlySeries.maxVal) * 100);
              const net = m.revenue - m.costs;
              return (
                <div key={m.key} className="flex flex-col items-center gap-2">
                  <div className="flex h-36 w-full items-end justify-center gap-1.5 rounded-lg bg-muted/30 px-2 pt-3 pb-1">
                    <div
                      className="w-3 sm:w-5 rounded-t bg-emerald-500/90 transition-all"
                      style={{ height: `${m.revenue > 0 ? Math.max(6, revPct) : 2}%` }}
                      title={`Дохід: ${formatMoney(m.revenue, chartCurrency)}`}
                    />
                    <div
                      className="w-3 sm:w-5 rounded-t bg-rose-500/85 transition-all"
                      style={{ height: `${m.costs > 0 ? Math.max(6, costPct) : 2}%` }}
                      title={`Витрати: ${formatMoney(m.costs, chartCurrency)}`}
                    />
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-medium capitalize">{m.label}</p>
                    <p
                      className={cn(
                        "font-mono text-[10px] sm:text-[11px]",
                        net > 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : net < 0
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-muted-foreground"
                      )}
                    >
                      {net > 0 ? "+" : ""}
                      {Math.round(net)} {chartCurrency === "EUR" ? "€" : chartCurrency === "USD" ? "$" : "₴"}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Add General Studio Expense */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {uk.financesPage.addGeneralExpense}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            id="general-expense-form"
            action={handleAddGeneralExpense}
            className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end"
          >
            <div className="space-y-1 sm:col-span-5">
              <Label htmlFor="gen-exp-title" className="text-xs">
                Назва (підписка Adobe, техніка, реклама, оренда...)
              </Label>
              <Input
                id="gen-exp-title"
                name="title"
                required
                placeholder="Adobe Lightroom / Реклама Instagram"
                className="h-9"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="gen-exp-amount" className="text-xs">
                Сума
              </Label>
              <Input
                id="gen-exp-amount"
                name="amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="25"
                className="h-9"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Валюта</Label>
              <Select
                value={expCurrency}
                onValueChange={(v) => setExpCurrency(v as Currency)}
              >
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="EUR">EUR</SelectItem>
                  <SelectItem value="UAH">UAH</SelectItem>
                  <SelectItem value="USD">USD</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="gen-exp-date" className="text-xs">
                Дата
              </Label>
              <Input
                id="gen-exp-date"
                name="date"
                type="date"
                defaultValue={toDateInputValue(new Date())}
                className="h-9"
              />
            </div>

            <input type="hidden" name="isPaid" value="true" />

            <div className="sm:col-span-1">
              <Button
                type="submit"
                size="sm"
                className="h-9 w-full gap-1"
                disabled={isPending}
              >
                <Plus className="h-4 w-4" />
                <span className="sm:hidden">Додати</span>
              </Button>
            </div>

            {error ? (
              <p className="text-xs text-destructive sm:col-span-12">{error}</p>
            ) : null}
          </form>
        </CardContent>
      </Card>

      {/* Expenses Ledger */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">
            Реєстр витрат ({periodExpenses.length})
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={onlyGeneral ? "default" : "outline"}
              className="h-8 text-xs"
              onClick={() => setOnlyGeneral((v) => !v)}
            >
              {onlyGeneral
                ? uk.financesPage.generalExpensesOnly
                : uk.financesPage.allExpenses}
            </Button>
            <ExportCsvButton
              scope="expenses"
              label={uk.dashboard.exportExpensesCsv}
            />
          </div>
        </CardHeader>
        <CardContent>
          {periodExpenses.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Витрат за вибраний період немає.
            </p>
          ) : (
            <div className="space-y-2">
              {periodExpenses.map((exp) => (
                <div
                  key={exp.id}
                  className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          await toggleExpensePaidAction(
                            exp.id,
                            !exp.isPaid,
                            exp.shootId
                          );
                        })
                      }
                      className="shrink-0 text-muted-foreground hover:text-foreground"
                    >
                      {exp.isPaid ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Circle className="h-4 w-4" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-medium">
                          {exp.title}
                        </span>
                        {exp.shootId && exp.shootTitle ? (
                          <Link
                            href={`/shoots/${exp.shootId}`}
                            className="text-xs text-sky-700 hover:underline dark:text-sky-400"
                          >
                            {exp.shootTitle}
                          </Link>
                        ) : (
                          <Badge variant="secondary" className="text-[10px]">
                            Загальна витрата
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatDateUk(exp.date)} •{" "}
                        {exp.isPaid ? uk.common.paid : uk.common.unpaid}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono font-semibold">
                      {formatMoney(exp.amount, exp.currency)}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          await deleteExpenseAction(exp.id, exp.shootId);
                        })
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
        </TabsContent>

        <TabsContent value="invoices" className="space-y-6">
          {/* Receivables Summary */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Очікується до оплати</p>
                <div className="mt-1 flex flex-wrap gap-2 font-mono text-xl font-bold">
                  {receivables.currencies.map((cur) => (
                    <span key={cur}>
                      {formatMoney(receivables.outstandingByCur[cur], cur)}
                    </span>
                  ))}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Зйомок з неповною оплатою</p>
                <p className="mt-1 text-2xl font-bold">{receivables.unpaidCount}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Прострочених інвойсів</p>
                <p
                  className={cn(
                    "mt-1 text-2xl font-bold",
                    receivables.overdueCount > 0 && "text-rose-600 dark:text-rose-400"
                  )}
                >
                  {receivables.overdueCount}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ["UNPAID", "Очікують оплати"],
                    ["OVERDUE", "Прострочені"],
                    ["PAID", "Оплачені"],
                    ["ALL", "Усі"],
                  ] as const
                ).map(([key, label]) => (
                  <Button
                    key={key}
                    type="button"
                    size="sm"
                    variant={invoiceFilter === key ? "default" : "outline"}
                    onClick={() => setInvoiceFilter(key)}
                    className="h-8 text-xs"
                  >
                    {label}
                  </Button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">Мова нагадування:</span>
                <div className="flex rounded-md border bg-muted/40 p-0.5">
                  {(["UK", "DE", "EN"] as const).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setReminderLang(lang)}
                      className={cn(
                        "rounded px-2 py-0.5 text-[11px] font-medium",
                        reminderLang === lang
                          ? "bg-background text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-2.5">
              {filteredInvoiceShoots.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Немає зйомок у цій категорії.
                </p>
              ) : (
                filteredInvoiceShoots.map((s) => {
                  const paid = s.isFullyPaid
                    ? s.price
                    : s.isDepositPaid
                      ? s.deposit
                      : 0;
                  const balance = Math.max(0, s.price - paid);
                  const isOverdue =
                    !s.isFullyPaid &&
                    balance > 0 &&
                    Boolean(s.paymentDueDate) &&
                    new Date(s.paymentDueDate!).getTime() < Date.now();

                  return (
                    <div
                      key={s.id}
                      className={cn(
                        "flex flex-col gap-3 rounded-lg border p-3.5 sm:flex-row sm:items-center sm:justify-between",
                        isOverdue && "border-rose-300 dark:border-rose-800/70"
                      )}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/shoots/${s.id}`}
                            className="font-semibold hover:underline"
                          >
                            {s.title}
                          </Link>
                          {s.invoiceNumber ? (
                            <Badge variant="outline" className="font-mono text-[10px]">
                              {s.invoiceNumber}
                            </Badge>
                          ) : null}
                          {isOverdue ? (
                            <Badge
                              variant="outline"
                              className="gap-1 border-rose-300 bg-rose-50 text-[10px] text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                            >
                              <AlertTriangle className="h-2.5 w-2.5" />
                              Прострочено до {formatDateUk(s.paymentDueDate)}
                            </Badge>
                          ) : null}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {s.clientName} • {formatDateUk(s.startTime)} • Ціна:{" "}
                          <strong className="text-foreground">
                            {formatMoney(s.price, s.currency)}
                          </strong>{" "}
                          {s.deposit > 0
                            ? `(завдаток ${formatMoney(s.deposit, s.currency)})`
                            : ""}
                          {balance > 0 ? (
                            <>
                              {" "}
                              • Залишок:{" "}
                              <strong className="text-amber-700 dark:text-amber-300">
                                {formatMoney(balance, s.currency)}
                              </strong>
                            </>
                          ) : null}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant={s.isDepositPaid ? "secondary" : "outline"}
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              await updateShootPaymentStatusAction(s.id, {
                                isDepositPaid: !s.isDepositPaid,
                              });
                            })
                          }
                          className={cn(
                            "h-8 gap-1 text-xs",
                            s.isDepositPaid &&
                              "text-emerald-700 dark:text-emerald-400"
                          )}
                        >
                          {s.isDepositPaid ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <Circle className="h-3.5 w-3.5" />
                          )}
                          <span>Завдаток</span>
                        </Button>

                        <Button
                          type="button"
                          size="sm"
                          variant={s.isFullyPaid ? "default" : "outline"}
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () => {
                              await updateShootPaymentStatusAction(s.id, {
                                isFullyPaid: !s.isFullyPaid,
                              });
                            })
                          }
                          className="h-8 gap-1 text-xs"
                        >
                          {s.isFullyPaid ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <Circle className="h-3.5 w-3.5" />
                          )}
                          <span>Повна оплата</span>
                        </Button>

                        {!s.isFullyPaid && balance > 0 ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void handleCopyPaymentReminder(s)}
                            className="h-8 gap-1 text-xs"
                          >
                            {copiedReminderId === s.id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                                <span>Скопійовано</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                <span>Нагадати</span>
                              </>
                            )}
                          </Button>
                        ) : null}

                        <Button asChild size="sm" variant="outline" className="h-8 gap-1 text-xs">
                          <a href={`/api/shoots/${s.id}/invoice`} download>
                            <FileText className="h-3.5 w-3.5" />
                            <span>
                              PDF ({studioSettings.invoiceLocale === "uk" ? "UA" : "DE"})
                            </span>
                          </a>
                        </Button>
                        <Button
                          asChild
                          size="sm"
                          variant="ghost"
                          className="h-8 px-2 text-xs text-muted-foreground"
                          title={
                            studioSettings.invoiceLocale === "uk"
                              ? "Рахунок німецькою (DE)"
                              : "Рахунок українською (UA)"
                          }
                        >
                          <a
                            href={`/api/shoots/${s.id}/invoice?lang=${studioSettings.invoiceLocale === "uk" ? "de" : "uk"}`}
                            download
                          >
                            <span>
                              {studioSettings.invoiceLocale === "uk" ? "DE" : "UA"}
                            </span>
                          </a>
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="certificates" className="space-y-6">
          <GiftCertificatesTab
            certificates={certificates}
            defaultLocale={studioSettings.invoiceLocale === "uk" ? "uk" : "de"}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
