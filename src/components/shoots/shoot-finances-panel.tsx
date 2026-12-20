"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Currency } from "@prisma/client";
import { Check, CheckCircle2, Circle, Gift, Plus, Sparkles, Trash2 } from "lucide-react";
import {
  createShootExtraAction,
  deleteShootExtraAction,
  redeemGiftCertificateAction,
  toggleShootExtraPaidAction,
  toggleShootTfpAction,
} from "@/app/actions/finances-pro";
import {
  createExpenseAction,
  deleteExpenseAction,
  toggleExpensePaidAction,
  updateShootPaymentStatusAction,
} from "@/app/actions/shoots";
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
import { Separator } from "@/components/ui/separator";
import { uk } from "@/lib/i18n/uk";
import { cn, formatDateUk, formatMoney, toDateInputValue } from "@/lib/utils";

export interface ExpenseItem {
  id: string;
  title: string;
  amount: number;
  currency: Currency;
  isPaid: boolean;
  payerType?: string;
  date: string;
}

export interface ShootExtraItem {
  id: string;
  title: string;
  amount: number;
  isPaid: boolean;
}

export function ShootFinancesPanel({
  shootId,
  price,
  deposit,
  isDepositPaid,
  isFullyPaid,
  isTfp = false,
  currency,
  extras = [],
  redeemedCertificate = null,
  availableCertificates = [],
  expenses,
  crewFees = [],
}: {
  shootId: string;
  price: number;
  deposit: number;
  isDepositPaid: boolean;
  isFullyPaid: boolean;
  isTfp?: boolean;
  currency: Currency;
  extras?: ShootExtraItem[];
  redeemedCertificate?: { code: string; amount: number; currency: Currency } | null;
  availableCertificates?: Array<{
    id: string;
    code: string;
    recipientName: string;
    amount: number;
    currency: Currency;
  }>;
  expenses: ExpenseItem[];
  crewFees?: { fee: number; currency: Currency }[];
}) {
  const router = useRouter();
  const [expCurrency, setExpCurrency] = useState<Currency>(currency);
  const [expPayerType, setExpPayerType] = useState<"STUDIO" | "CLIENT_COMPENSATED">("STUDIO");
  const [selectedCertId, setSelectedCertId] = useState<string>(
    availableCertificates[0]?.id ?? ""
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const extrasTotal = extras.reduce((sum, ex) => sum + ex.amount, 0);
  const compensatedExpenses = expenses
    .filter((e) => e.payerType === "CLIENT_COMPENSATED" && e.currency === currency)
    .reduce((sum, e) => sum + e.amount, 0);

  const sameCurrencyExpenses = expenses
    .filter((e) => e.currency === currency && e.payerType !== "CLIENT_COMPENSATED")
    .reduce((sum, e) => sum + e.amount, 0);
  const sameCurrencyCrewFees = crewFees
    .filter((c) => c.currency === currency)
    .reduce((sum, c) => sum + c.fee, 0);
  const hasOtherCurrencies =
    expenses.some((e) => e.currency !== currency) ||
    crewFees.some((c) => c.currency !== currency);

  const grossTotal = isTfp ? 0 : price + extrasTotal + compensatedExpenses;
  const balance =
    isTfp || isFullyPaid
      ? 0
      : Math.max(0, grossTotal - (isDepositPaid ? deposit : 0));
  const netProfit = (isTfp ? 0 : price + extrasTotal) - sameCurrencyExpenses - sameCurrencyCrewFees;

  function handleAddExpense(formData: FormData) {
    setError(null);
    formData.set("shootId", shootId);
    formData.set("currency", expCurrency);
    formData.set("payerType", expPayerType);

    startTransition(async () => {
      const res = await createExpenseAction(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      const form = document.getElementById(
        "add-expense-form"
      ) as HTMLFormElement | null;
      form?.reset();
    });
  }

  function handleAddExtra(formData: FormData) {
    setError(null);
    formData.set("shootId", shootId);
    startTransition(async () => {
      const res = await createShootExtraAction(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      const form = document.getElementById(
        "add-extra-form"
      ) as HTMLFormElement | null;
      form?.reset();
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <span>{uk.shoots.finances.title}</span>
          {isTfp ? (
            <Badge
              variant="outline"
              className="border-border bg-secondary text-[10px] font-medium text-foreground"
            >
              TFP
            </Badge>
          ) : null}
          {redeemedCertificate ? (
            <Badge className="bg-emerald-600 text-[10px] text-white">
              Сертифікат {redeemedCertificate.code}
            </Badge>
          ) : null}
        </CardTitle>
        <div className="flex flex-wrap items-center gap-2">
          {!isTfp ? (
            <label
              className={cn(
                "inline-flex h-7 cursor-pointer items-center gap-2 rounded-[4px] border px-2.5 text-xs font-medium transition-colors",
                isFullyPaid
                  ? "border-emerald-700/30 bg-emerald-50/80 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/35 dark:text-emerald-200"
                  : "border-border bg-background text-foreground hover:border-[var(--brand-orange-text)]"
              )}
              title="Один клік — оновити статус повної оплати по всій системі"
            >
              <input
                type="checkbox"
                checked={isFullyPaid}
                disabled={isPending}
                onChange={(e) => {
                  const nextPaid = e.target.checked;
                  startTransition(async () => {
                    await updateShootPaymentStatusAction(shootId, {
                      isFullyPaid: nextPaid,
                    });
                    router.refresh();
                  });
                }}
                className="h-3.5 w-3.5 accent-emerald-600"
              />
              <span>Сплачено</span>
            </label>
          ) : null}

          <Button
            type="button"
            size="sm"
            variant={isTfp ? "default" : "outline"}
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                await toggleShootTfpAction(shootId, !isTfp);
                router.refresh();
              })
            }
            className="h-7 gap-1 text-xs"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{isTfp ? "TFP увімкнено" : "Позначити як TFP"}</span>
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Financial Summary */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-[6px] border p-3">
            <p className="text-xs text-muted-foreground">
              {uk.shoots.finances.price}
            </p>
            <p className="t-num mt-1 text-lg font-semibold">
              {isTfp ? "TFP (0)" : formatMoney(grossTotal, currency)}
            </p>
            {extrasTotal > 0 && !isTfp ? (
              <p className="t-num mt-0.5 text-[11px] text-muted-foreground">
                +доплати {formatMoney(extrasTotal, currency)}
              </p>
            ) : null}
          </div>

          <div className="rounded-[6px] border p-3">
            <p className="text-xs text-muted-foreground">
              {uk.shoots.finances.deposit}
            </p>
            <p className="t-num mt-1 text-lg font-semibold">
              {formatMoney(deposit, currency)}
            </p>
            {deposit <= 0 ? (
              <span className="mt-1 inline-block text-[11px] text-muted-foreground">
                Без завдатку
              </span>
            ) : (
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    await updateShootPaymentStatusAction(shootId, {
                      isDepositPaid: !isDepositPaid,
                    });
                    router.refresh();
                  })
                }
                className={cn(
                  "mt-1 inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 text-[11px] font-medium transition-colors",
                  isDepositPaid
                    ? "border-emerald-700/25 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200"
                    : "border-border bg-secondary/70 text-foreground hover:border-[var(--brand-orange-text)]"
                )}
                title="Натисніть, щоб перемкнути статус оплати завдатку"
              >
                {isDepositPaid ? <Check className="h-3 w-3" /> : null}
                <span>
                  {isDepositPaid ? uk.common.paid : uk.common.unpaid}
                </span>
              </button>
            )}
          </div>

          <div className="rounded-[6px] border p-3">
            <p className="text-xs text-muted-foreground">
              {uk.shoots.finances.balance}
            </p>
            <p className="t-num mt-1 text-lg font-semibold">
              {formatMoney(balance, currency)}
            </p>
            {isTfp ? (
              <span className="mt-1 inline-block text-[11px] text-muted-foreground">
                Без оплати (TFP)
              </span>
            ) : (
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    await updateShootPaymentStatusAction(shootId, {
                      isFullyPaid: !isFullyPaid,
                    });
                    router.refresh();
                  })
                }
                className={cn(
                  "mt-1 inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 text-[11px] font-medium transition-colors active:scale-[0.98]",
                  isFullyPaid
                    ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
                    : "border-border bg-background text-foreground hover:border-[var(--brand-orange-text)] hover:text-[var(--brand-orange-text)]"
                )}
                title="Натисніть, щоб швидко змінити статус повної оплати"
              >
                {isFullyPaid ? <Check className="h-3 w-3" /> : null}
                <span>
                  {isFullyPaid
                    ? uk.shoots.finances.fullyPaid
                    : "Позначити сплаченим"}
                </span>
              </button>
            )}
          </div>

          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">
              {uk.shoots.finances.totalExpenses}
            </p>
            <p className="mt-1 text-lg font-bold text-rose-600">
              {formatMoney(sameCurrencyExpenses + sameCurrencyCrewFees, currency)}
            </p>
            {sameCurrencyCrewFees > 0 ? (
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Команда: {formatMoney(sameCurrencyCrewFees, currency)}
              </p>
            ) : null}
          </div>

          <div className="col-span-2 rounded-lg border bg-muted/40 p-3 sm:col-span-1">
            <p className="text-xs text-muted-foreground">
              {uk.shoots.finances.netProfit}
            </p>
            <p
              className={cn(
                "mt-1 text-lg font-bold",
                netProfit >= 0
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400"
              )}
            >
              {formatMoney(netProfit, currency)}
            </p>
          </div>
        </div>

        {hasOtherCurrencies ? (
          <p className="text-xs text-amber-700">
            {uk.shoots.finances.mixedCurrencyHint}
          </p>
        ) : null}

        <Separator />

        {/* Extras & Gift Certificate Redemption */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Доплати до зйомки (дод. ретуш / година)</h3>
            {!redeemedCertificate && availableCertificates.length > 0 && !isFullyPaid ? (
              <div className="flex items-center gap-1.5">
                <select
                  value={selectedCertId}
                  onChange={(e) => setSelectedCertId(e.target.value)}
                  className="h-8 border border-input bg-background px-2 text-xs"
                >
                  {availableCertificates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.recipientName} ({formatMoney(c.amount, c.currency)})
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isPending || !selectedCertId}
                  onClick={() =>
                    startTransition(async () => {
                      const res = await redeemGiftCertificateAction(
                        selectedCertId,
                        shootId
                      );
                      if (!res.ok) setError(res.error);
                    })
                  }
                  className="h-8 gap-1 text-xs"
                >
                  <Gift className="h-3.5 w-3.5 text-[var(--brand-orange-text)]" />
                  <span>Погасити сертифікатом</span>
                </Button>
              </div>
            ) : null}
          </div>

          {extras.length > 0 ? (
            <div className="space-y-1.5">
              {extras.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between gap-2 border px-3 py-2 text-sm"
                >
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          await toggleShootExtraPaidAction(
                            ex.id,
                            !ex.isPaid,
                            shootId
                          );
                        })
                      }
                      className="text-muted-foreground hover:text-foreground"
                    >
                      {ex.isPaid ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Circle className="h-4 w-4" />
                      )}
                    </button>
                    <span className="font-medium">{ex.title}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold">
                      +{formatMoney(ex.amount, currency)}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          await deleteShootExtraAction(ex.id, shootId);
                        })
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          <form
            id="add-extra-form"
            action={handleAddExtra}
            className="grid grid-cols-1 gap-2 border bg-muted/30 p-2.5 sm:grid-cols-12 sm:items-end"
          >
            <div className="space-y-1 sm:col-span-7">
              <Label htmlFor="extra-title" className="text-xs">
                Послуга / доплата (потрапить у PDF-інвойс)
              </Label>
              <Input
                id="extra-title"
                name="title"
                required
                placeholder="Напр. Додаткова ретуш 10 фото / +1 година"
                className="h-8 bg-background text-xs"
              />
            </div>
            <div className="space-y-1 sm:col-span-3">
              <Label htmlFor="extra-amount" className="text-xs">
                Сума ({currency})
              </Label>
              <Input
                id="extra-amount"
                name="amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="40"
                className="h-8 bg-background text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <Button
                type="submit"
                size="sm"
                variant="secondary"
                disabled={isPending}
                className="h-8 w-full gap-1 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Додати</span>
              </Button>
            </div>
          </form>
        </div>

        <Separator />

        {/* Expenses List */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">
            {uk.shoots.finances.expenses}
          </h3>

          {expenses.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {uk.shoots.finances.noExpenses}
            </p>
          ) : (
            <div className="space-y-2">
              {expenses.map((exp) => (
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
                            shootId
                          );
                        })
                      }
                      title={exp.isPaid ? uk.common.paid : uk.common.unpaid}
                      className="shrink-0 text-muted-foreground hover:text-foreground"
                    >
                      {exp.isPaid ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Circle className="h-4 w-4" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {exp.title}{" "}
                        {exp.payerType === "CLIENT_COMPENSATED" ? (
                          <span className="ml-1 border border-[#FF6600]/50 bg-[#FF6600]/15 px-1.5 py-0.5 text-[10px] font-normal text-[#A84300] dark:text-[#FF7A1F]">
                            Компенсує клієнт (в інвойс)
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateUk(exp.date)} •{" "}
                        {exp.isPaid ? uk.common.paid : uk.common.unpaid}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-semibold">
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
                          await deleteExpenseAction(exp.id, shootId);
                        })
                      }
                      aria-label={uk.common.delete}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Add Expense Form */}
          <form
            id="add-expense-form"
            action={handleAddExpense}
            className="grid grid-cols-1 gap-3 rounded-lg border bg-muted/40 p-3 sm:grid-cols-12 sm:items-end"
          >
            <div className="space-y-1 sm:col-span-4">
              <Label htmlFor="exp-title" className="text-xs">
                {uk.shoots.finances.expenseTitle}
              </Label>
              <Input
                id="exp-title"
                name="title"
                required
                placeholder="Оренда студії / Таксі"
                className="h-9 bg-background"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="exp-amount" className="text-xs">
                {uk.shoots.finances.expenseAmount}
              </Label>
              <Input
                id="exp-amount"
                name="amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="50"
                className="h-9 bg-background"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">{uk.shoots.fields.currency}</Label>
              <Select
                value={expCurrency}
                onValueChange={(v) => setExpCurrency(v as Currency)}
              >
                <SelectTrigger className="h-9 bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="EUR">EUR</SelectItem>
                  <SelectItem value="UAH">UAH</SelectItem>
                  <SelectItem value="USD">USD</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1 sm:col-span-3">
              <Label className="text-xs">Хто сплачує</Label>
              <Select
                value={expPayerType}
                onValueChange={(v) =>
                  setExpPayerType(v as "STUDIO" | "CLIENT_COMPENSATED")
                }
              >
                <SelectTrigger className="h-9 bg-background text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="STUDIO">Витрата студії</SelectItem>
                  <SelectItem value="CLIENT_COMPENSATED">
                    Компенсує клієнт (в інвойс)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <input
              type="hidden"
              name="date"
              value={toDateInputValue(new Date())}
            />

            <input type="hidden" name="isPaid" value="true" />

            <div className="sm:col-span-1">
              <Button
                type="submit"
                size="sm"
                className="h-9 w-full gap-1"
                disabled={isPending}
              >
                <Plus className="h-4 w-4" />
                <span className="sm:hidden">{uk.shoots.finances.addExpense}</span>
              </Button>
            </div>

            {error ? (
              <p className="text-xs text-destructive sm:col-span-12">{error}</p>
            ) : null}
          </form>
        </div>
      </CardContent>
    </Card>
  );
}
