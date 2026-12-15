"use client";

import { useMemo, useState } from "react";
import type { Currency, QuoteStatus } from "@prisma/client";
import {
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  Mail,
  Phone,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatDateUk, formatMoney } from "@/lib/utils";

export interface PublicQuoteItem {
  id: string;
  title: string;
  description?: string;
  price: number;
  isOptional: boolean;
  isSelected: boolean;
}

export function ClientQuoteView({
  token,
  title,
  clientName,
  initialStatus,
  currency,
  depositPercent,
  validUntil,
  notes,
  initialItems,
  initialComment,
  studio,
}: {
  token: string;
  title: string;
  clientName: string;
  initialStatus: QuoteStatus;
  currency: Currency;
  depositPercent: number;
  validUntil: string | null;
  notes: string | null;
  initialItems: PublicQuoteItem[];
  initialComment: string | null;
  studio: {
    businessName: string;
    email: string | null;
    phone: string | null;
    iban: string | null;
    logoUrl?: string | null;
    brandColor?: string | null;
  };
}) {
  const [status, setStatus] = useState<QuoteStatus>(initialStatus);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    initialItems.filter((i) => !i.isOptional || i.isSelected).map((i) => i.id)
  );
  const [comment, setComment] = useState(initialComment ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isFinal = status === "ACCEPTED" || status === "DECLINED";

  const totalAmount = useMemo(() => {
    const set = new Set(selectedIds);
    return initialItems
      .filter((i) => !i.isOptional || set.has(i.id))
      .reduce((sum, i) => sum + i.price, 0);
  }, [initialItems, selectedIds]);

  const depositAmount = Math.round((totalAmount * depositPercent) / 100);

  function toggleOptional(id: string) {
    if (isFinal) return;
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function submitResponse(action: "ACCEPT" | "DECLINE") {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/quotes/${token}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          selectedItemIds: selectedIds,
          clientComment: comment.trim() || undefined,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        status?: QuoteStatus;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Не вдалося надіслати відповідь");
        return;
      }
      setStatus(json.status ?? (action === "ACCEPT" ? "ACCEPTED" : "DECLINED"));
    } catch {
      setError("Помилка з’єднання. Спробуйте ще раз.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-8">
      <div className="text-center space-y-2">
        {studio.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={studio.logoUrl}
            alt={studio.businessName}
            className="mx-auto mb-2 h-12 max-w-[180px] object-contain"
          />
        ) : (
          <div className="mb-2 flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/bartosh-logo_light-bg.svg"
              alt="BARTOSH photography"
              className="h-9 w-auto dark:hidden"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/bartosh-logo_dark-bg.svg"
              alt="BARTOSH photography"
              className="hidden h-9 w-auto dark:block"
            />
          </div>
        )}
        <Badge
          variant="outline"
          className="gap-1.5 border-[#E6E0D9] bg-[#F3E6DA] px-3 py-1 text-xs font-medium text-[#1F1A17]"
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{
              backgroundColor:
                studio.brandColor && studio.brandColor !== "#18181b"
                  ? studio.brandColor
                  : "#FF6600",
            }}
          />
          <span>{studio.businessName}</span>
        </Badge>
        <h1 className="font-display text-2xl font-light tracking-[-0.02em] sm:text-3xl">
          {title}
        </h1>
        <p className="text-sm text-muted-foreground">
          Підготовлено персонально для <strong>{clientName}</strong>
        </p>
        {validUntil ? (
          <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            <span>Дійсна до {formatDateUk(validUntil)}</span>
          </p>
        ) : null}
      </div>

      {status === "ACCEPTED" ? (
        <Card className="border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/40">
          <CardContent className="flex items-start gap-3 p-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                Пропозицію підтверджено!
              </p>
              <p className="text-xs text-emerald-800 dark:text-emerald-300">
                Дякуємо! Фотограф уже отримав сповіщення. Загальна вартість:{" "}
                <strong>{formatMoney(totalAmount, currency)}</strong>
                {depositPercent > 0
                  ? ` (рекомендований завдаток ${depositPercent}%: ${formatMoney(depositAmount, currency)})`
                  : ""}
                .
              </p>
              {studio.iban ? (
                <p className="pt-1 font-mono text-xs text-emerald-900 dark:text-emerald-200">
                  IBAN: {studio.iban}
                </p>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {status === "DECLINED" ? (
        <Card className="border-rose-300 bg-rose-50/70 dark:border-rose-800 dark:bg-rose-950/40">
          <CardContent className="flex items-center gap-3 p-4 text-sm">
            <XCircle className="h-5 w-5 shrink-0 text-rose-600" />
            <span>
              Пропозицію відхилено. Якщо умови зміняться — напишіть фотографу.
            </span>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileCheck2 className="h-4 w-4 text-muted-foreground" />
            <span>Склад пакету та додаткові опції</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {initialItems.map((item) => {
            const isChecked = !item.isOptional || selectedIds.includes(item.id);
            return (
              <div
                key={item.id}
                onClick={() => item.isOptional && toggleOptional(item.id)}
                className={cn(
                  "flex items-start justify-between gap-3 rounded-lg border p-3.5 transition-colors",
                  item.isOptional && !isFinal && "cursor-pointer hover:bg-muted/50",
                  isChecked
                    ? "border-primary/40 bg-muted/30"
                    : "opacity-70"
                )}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={cn(
                      "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs",
                      isChecked
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-muted-foreground/40 bg-background"
                    )}
                  >
                    {isChecked ? <Check className="h-3.5 w-3.5" /> : null}
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{item.title}</span>
                      {item.isOptional ? (
                        <Badge variant="outline" className="text-[10px]">
                          Додаткова опція
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[10px]">
                          У пакеті
                        </Badge>
                      )}
                    </div>
                    {item.description ? (
                      <p className="text-xs text-muted-foreground">
                        {item.description}
                      </p>
                    ) : null}
                  </div>
                </div>
                <span className="shrink-0 font-mono text-sm font-semibold">
                  {formatMoney(item.price, currency)}
                </span>
              </div>
            );
          })}

          <div className="mt-4 flex flex-col gap-2 rounded-xl border bg-muted/40 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Разом до сплати</p>
              <p className="font-mono text-2xl font-bold">
                {formatMoney(totalAmount, currency)}
              </p>
            </div>
            {depositPercent > 0 ? (
              <div className="text-left sm:text-right">
                <p className="text-xs text-muted-foreground">
                  Завдаток для бронювання ({depositPercent}%)
                </p>
                <p className="font-mono text-base font-semibold">
                  {formatMoney(depositAmount, currency)}
                </p>
              </div>
            ) : null}
          </div>

          {notes ? (
            <div className="rounded-lg border bg-muted/25 p-3 text-xs text-muted-foreground whitespace-pre-wrap">
              {notes}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {!isFinal ? (
        <Card>
          <CardContent className="space-y-3 p-4">
            <label className="block text-xs font-medium text-muted-foreground">
              Побажання або коментар (дата, локація, деталі)
            </label>
            <Textarea
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Наприклад: зручно у суботу вранці, хочемо також візажиста..."
            />

            {error ? (
              <p className="text-xs text-destructive" role="alert">
                {error}
              </p>
            ) : null}

            <div className="flex flex-col gap-2 pt-1 sm:flex-row">
              <Button
                type="button"
                className="flex-1 gap-1.5"
                disabled={submitting}
                onClick={() => void submitResponse("ACCEPT")}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Підтвердити пропозицію</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => void submitResponse("DECLINE")}
              >
                Відхилити
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {studio.email || studio.phone ? (
        <div className="flex flex-wrap items-center justify-center gap-4 pt-2 text-xs text-muted-foreground">
          {studio.phone ? (
            <span className="inline-flex items-center gap-1">
              <Phone className="h-3.5 w-3.5" />
              {studio.phone}
            </span>
          ) : null}
          {studio.email ? (
            <span className="inline-flex items-center gap-1">
              <Mail className="h-3.5 w-3.5" />
              {studio.email}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
