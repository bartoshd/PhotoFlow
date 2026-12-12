"use client";

import { useState, useTransition } from "react";
import type { Currency } from "@prisma/client";
import { CheckCircle2, Circle, Plus, Trash2 } from "lucide-react";
import {
  createExpenseAction,
  deleteExpenseAction,
  toggleExpensePaidAction,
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
  date: string;
}

export function ShootFinancesPanel({
  shootId,
  price,
  deposit,
  isDepositPaid,
  isFullyPaid,
  currency,
  expenses,
  crewFees = [],
}: {
  shootId: string;
  price: number;
  deposit: number;
  isDepositPaid: boolean;
  isFullyPaid: boolean;
  currency: Currency;
  expenses: ExpenseItem[];
  crewFees?: { fee: number; currency: Currency }[];
}) {
  const [expCurrency, setExpCurrency] = useState<Currency>(currency);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const sameCurrencyExpenses = expenses
    .filter((e) => e.currency === currency)
    .reduce((sum, e) => sum + e.amount, 0);
  const sameCurrencyCrewFees = crewFees
    .filter((c) => c.currency === currency)
    .reduce((sum, c) => sum + c.fee, 0);
  const hasOtherCurrencies =
    expenses.some((e) => e.currency !== currency) ||
    crewFees.some((c) => c.currency !== currency);

  const balance = isFullyPaid
    ? 0
    : Math.max(0, price - (isDepositPaid ? deposit : 0));
  const netProfit = price - sameCurrencyExpenses - sameCurrencyCrewFees;

  function handleAddExpense(formData: FormData) {
    setError(null);
    formData.set("shootId", shootId);
    formData.set("currency", expCurrency);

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

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{uk.shoots.finances.title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Financial Summary */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">
              {uk.shoots.finances.price}
            </p>
            <p className="mt-1 text-lg font-bold">
              {formatMoney(price, currency)}
            </p>
          </div>

          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">
              {uk.shoots.finances.deposit}
            </p>
            <p className="mt-1 text-lg font-bold">
              {formatMoney(deposit, currency)}
            </p>
            <Badge
              variant={isDepositPaid ? "default" : "secondary"}
              className="mt-1 text-[10px]"
            >
              {isDepositPaid ? uk.common.paid : uk.common.unpaid}
            </Badge>
          </div>

          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">
              {uk.shoots.finances.balance}
            </p>
            <p className="mt-1 text-lg font-bold">
              {formatMoney(balance, currency)}
            </p>
            <Badge
              variant={isFullyPaid ? "default" : "outline"}
              className="mt-1 text-[10px]"
            >
              {isFullyPaid
                ? uk.shoots.finances.fullyPaid
                : "Очікує оплати"}
            </Badge>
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
                      <p className="truncate font-medium">{exp.title}</p>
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
            <div className="space-y-1 sm:col-span-5">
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

            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="exp-date" className="text-xs">
                Дата
              </Label>
              <Input
                id="exp-date"
                name="date"
                type="date"
                defaultValue={toDateInputValue(new Date())}
                className="h-9 bg-background"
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
