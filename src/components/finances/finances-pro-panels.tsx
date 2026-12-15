"use client";

import { useState, useTransition } from "react";
import type { Currency } from "@prisma/client";
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Download,
  ExternalLink,
  Gift,
  Landmark,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  createGiftCertificateAction,
  deleteGiftCertificateAction,
  toggleGiftCertificatePaidAction,
} from "@/app/actions/finances-pro";
import { CopyLinkButton } from "@/components/shared/copy-link-button";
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
import type {
  FopTaxEstimate,
  KleinunternehmerProgress,
} from "@/lib/tax-calculator";
import { cn, formatDateUk, formatMoney } from "@/lib/utils";

export interface GiftCertificateRow {
  id: string;
  code: string;
  buyerName: string;
  recipientName: string;
  serviceLabel: string;
  amount: number;
  currency: Currency;
  language: string;
  issuedAt: string;
  expiresAt: string | null;
  isPaid: boolean;
  redeemedShootId: string | null;
  redeemedShootTitle: string | null;
  redeemedAt: string | null;
  notes: string | null;
}

export function TaxComplianceCards({
  fopEstimate,
  kleinunternehmer,
}: {
  fopEstimate: FopTaxEstimate | null;
  kleinunternehmer: KleinunternehmerProgress | null;
}) {
  if (!fopEstimate && !kleinunternehmer) return null;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {fopEstimate ? (
        <Card className="border-sky-300/60 bg-sky-50/40 dark:border-sky-800/60 dark:bg-sky-950/20">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between gap-2 text-base">
              <span className="flex items-center gap-2">
                <Landmark className="h-4 w-4 text-sky-700 dark:text-sky-400" />
                <span>Податковий резерв ФОП (UA)</span>
              </span>
              <Badge variant="outline" className="font-mono text-[11px]">
                {fopEstimate.group === "GROUP_1"
                  ? "1 група"
                  : fopEstimate.group === "GROUP_2"
                    ? "2 група"
                    : fopEstimate.group === "GROUP_3_3"
                      ? "3 група + ПДВ"
                      : "3 група 5%"}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-muted-foreground">
                Відкласти на податки за місяць:
              </span>
              <span className="text-2xl font-bold text-sky-900 dark:text-sky-200">
                {formatMoney(fopEstimate.totalReserveUah, "UAH")}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 border-t pt-2 text-xs">
              <div>
                <p className="text-muted-foreground">Єдиний податок</p>
                <p className="font-semibold">
                  {formatMoney(fopEstimate.singleTaxUah, "UAH")}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Військовий збір</p>
                <p className="font-semibold">
                  {formatMoney(fopEstimate.militaryLevyUah, "UAH")}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">ЄСВ (22%)</p>
                <p className="font-semibold">
                  {formatMoney(fopEstimate.esvUah, "UAH")}
                </p>
              </div>
            </div>

            <p className="text-[11px] text-muted-foreground">
              База UAH за місяць: {formatMoney(fopEstimate.incomeUah, "UAH")}. Розрахунок орієнтовний за ставками 2026 р. (налаштуйте групу ФОП у «Налаштуваннях»).
            </p>
          </CardContent>
        </Card>
      ) : null}

      {kleinunternehmer ? (
        <Card
          className={cn(
            kleinunternehmer.status === "EXCEEDED"
              ? "border-rose-400 bg-rose-50/40 dark:border-rose-800 dark:bg-rose-950/20"
              : kleinunternehmer.status === "WARNING"
                ? "border-amber-400 bg-amber-50/40 dark:border-amber-800 dark:bg-amber-950/20"
                : ""
          )}
        >
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between gap-2 text-base">
              <span className="flex items-center gap-2">
                {kleinunternehmer.status === "OK" ? (
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                )}
                <span>Ліміт Kleinunternehmer (§ 19 UStG)</span>
              </span>
              <Badge variant="outline" className="font-mono text-[11px]">
                {kleinunternehmer.year} · {kleinunternehmer.percent}%
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-muted-foreground">
                Річний дохід (EUR) до порогу 25 000 €:
              </span>
              <span className="font-mono font-bold">
                {formatMoney(kleinunternehmer.revenueEur, "EUR")} /{" "}
                {formatMoney(kleinunternehmer.limitEur, "EUR")}
              </span>
            </div>

            <div className="h-2 w-full overflow-hidden bg-muted">
              <div
                className={cn(
                  "h-full transition-all",
                  kleinunternehmer.status === "EXCEEDED"
                    ? "bg-rose-600"
                    : kleinunternehmer.status === "WARNING"
                      ? "bg-amber-500"
                      : "bg-emerald-600"
                )}
                style={{ width: `${kleinunternehmer.percent}%` }}
              />
            </div>

            <p className="text-[11px] text-muted-foreground">
              {kleinunternehmer.status === "EXCEEDED"
                ? "Поріг § 19 UStG перевищено — проконсультуйтесь зі Steuerberater щодо ПДВ (19%)."
                : `Залишок до ліміту: ${formatMoney(kleinunternehmer.remainingEur, "EUR")}.`}
            </p>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

export function GiftCertificatesTab({
  certificates,
  defaultLocale = "uk",
}: {
  certificates: GiftCertificateRow[];
  defaultLocale?: "uk" | "de";
}) {
  const [currency, setCurrency] = useState<Currency>(
    defaultLocale === "uk" ? "UAH" : "EUR"
  );
  const [language, setLanguage] = useState<"uk" | "de" | "en">(defaultLocale);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const defaultExpiry = new Date(Date.now() + 180 * 86_400_000)
    .toISOString()
    .slice(0, 10);

  function handleCreate(formData: FormData) {
    setError(null);
    formData.set("currency", currency);
    formData.set("language", language);

    startTransition(async () => {
      const res = await createGiftCertificateAction(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      const form = document.getElementById(
        "create-certificate-form"
      ) as HTMLFormElement | null;
      form?.reset();
    });
  }

  const activeCount = certificates.filter((c) => !c.redeemedShootId).length;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Gift className="h-4 w-4 text-[var(--brand-orange-text)]" />
            <span>Оформити подарунковий сертифікат (UA / DE / EN PDF)</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            id="create-certificate-form"
            action={handleCreate}
            className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end"
          >
            <div className="space-y-1 sm:col-span-3">
              <Label htmlFor="cert-buyer" className="text-xs">
                Хто дарує *
              </Label>
              <Input
                id="cert-buyer"
                name="buyerName"
                required
                placeholder="Олександр"
                className="h-9"
              />
            </div>

            <div className="space-y-1 sm:col-span-3">
              <Label htmlFor="cert-recipient" className="text-xs">
                Кому (отримувач) *
              </Label>
              <Input
                id="cert-recipient"
                name="recipientName"
                required
                placeholder="Марія"
                className="h-9"
              />
            </div>

            <div className="space-y-1 sm:col-span-4">
              <Label htmlFor="cert-service" className="text-xs">
                Послуга / Пакет *
              </Label>
              <Input
                id="cert-service"
                name="serviceLabel"
                required
                placeholder="Портретна фотосесія (1 год)"
                className="h-9"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="cert-amount" className="text-xs">
                Номінал *
              </Label>
              <Input
                id="cert-amount"
                name="amount"
                type="number"
                step="0.01"
                min="1"
                required
                placeholder="200"
                className="h-9"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Валюта</Label>
              <Select
                value={currency}
                onValueChange={(v) => setCurrency(v as Currency)}
              >
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="EUR">EUR (€)</SelectItem>
                  <SelectItem value="UAH">UAH (₴)</SelectItem>
                  <SelectItem value="USD">USD ($)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Мова PDF</Label>
              <Select
                value={language}
                onValueChange={(v) => setLanguage(v as "uk" | "de" | "en")}
              >
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="uk">Українська (UA)</SelectItem>
                  <SelectItem value="de">Deutsch (DE)</SelectItem>
                  <SelectItem value="en">English (EN)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="cert-exp" className="text-xs">
                Дійсний до
              </Label>
              <Input
                id="cert-exp"
                name="expiresAt"
                type="date"
                defaultValue={defaultExpiry}
                className="h-9"
              />
            </div>

            <div className="space-y-1 sm:col-span-4">
              <Label htmlFor="cert-notes" className="text-xs">
                Побажання / Примітка
              </Label>
              <Input
                id="cert-notes"
                name="notes"
                placeholder="Теплі побажання на сертифікаті..."
                className="h-9"
              />
            </div>

            <input type="hidden" name="isPaid" value="true" />

            <div className="sm:col-span-2">
              <Button
                type="submit"
                size="sm"
                className="h-9 w-full gap-1.5"
                disabled={isPending}
              >
                <Plus className="h-4 w-4" />
                <span>Створити</span>
              </Button>
            </div>

            {error ? (
              <p className="text-xs text-destructive sm:col-span-12">{error}</p>
            ) : null}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between text-base">
            <span>
              Сертифікати ({certificates.length} всього · {activeCount} активних)
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {certificates.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Подарункових сертифікатів ще немає. Створіть перший вище — і завантажте готовий PDF для друку чи відправки в месенджер.
            </p>
          ) : (
            certificates.map((cert) => (
              <div
                key={cert.id}
                className="flex flex-col gap-3 border p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        await toggleGiftCertificatePaidAction(
                          cert.id,
                          !cert.isPaid
                        );
                      })
                    }
                    title={cert.isPaid ? "Оплачено" : "Не оплачено"}
                    className="mt-0.5 shrink-0 text-muted-foreground hover:text-foreground"
                  >
                    {cert.isPaid ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Circle className="h-4 w-4" />
                    )}
                  </button>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold">
                        {cert.code}
                      </span>
                      <span className="font-semibold">
                        {cert.recipientName}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        (від {cert.buyerName})
                      </span>
                      {cert.redeemedShootId ? (
                        <Badge className="bg-emerald-600 text-[10px] text-white">
                          Погашено: {cert.redeemedShootTitle || "Зйомка"}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px]">
                          Активний
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {cert.serviceLabel} · Видано {formatDateUk(cert.issuedAt)}
                      {cert.expiresAt
                        ? ` · Дійсний до ${formatDateUk(cert.expiresAt)}`
                        : " · Безстроковий"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-semibold">
                    {formatMoney(cert.amount, cert.currency)}
                  </span>

                  <CopyLinkButton
                    path={`/s/certificate/${cert.id}`}
                    label="Лінк"
                    variant="outline"
                    size="sm"
                  />

                  <Button
                    asChild
                    size="sm"
                    variant="ghost"
                    className="h-7 w-7 p-0"
                    title="Відкрити публічну сторінку сертифіката"
                  >
                    <a
                      href={`/s/certificate/${cert.id}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </Button>

                  {(["uk", "de", "en"] as const).map((code) => (
                    <Button
                      key={code}
                      asChild
                      size="sm"
                      variant={cert.language === code ? "outline" : "ghost"}
                      className="h-7 gap-1 px-2 text-[11px]"
                    >
                      <a
                        href={`/api/certificates/${cert.id}/pdf?lang=${code}`}
                        download
                      >
                        <Download className="h-3 w-3" />
                        <span>{code === "uk" ? "UA" : code.toUpperCase()}</span>
                      </a>
                    </Button>
                  ))}

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        await deleteGiftCertificateAction(cert.id);
                      })
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
