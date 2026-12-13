"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import type { Currency } from "@prisma/client";
import {
  AlertTriangle,
  BarChart3,
  Bot,
  Building2,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  FileSpreadsheet,
  FileText,
  Plus,
  Receipt,
  Send,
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
import { updateStudioSettingsAction } from "@/app/actions/studio";
import { ExportCsvButton } from "@/components/shared/export-csv-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
  date: string;
}

export interface StudioSettingsValues {
  businessName: string;
  ownerName: string | null;
  address: string | null;
  taxId: string | null;
  iban: string | null;
  bic: string | null;
  email: string | null;
  phone: string | null;
  isKleinunternehmer: boolean;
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

function StudioSettingsDialog({ settings }: { settings: StudioSettingsValues }) {
  const [open, setOpen] = useState(false);
  const [isKleinunternehmer, setIsKleinunternehmer] = useState(
    settings.isKleinunternehmer
  );
  const [digestEnabled, setDigestEnabled] = useState(settings.digestEnabled);
  const [digestTimezone, setDigestTimezone] = useState(settings.digestTimezone);
  const [shootReminderEnabled, setShootReminderEnabled] = useState(
    settings.shootReminderEnabled
  );
  const [shootReminderHoursBefore, setShootReminderHoursBefore] = useState(
    String(settings.shootReminderHoursBefore)
  );
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl ?? "");
  const [brandColor, setBrandColor] = useState(settings.brandColor || "#18181b");
  const [monthlyGoalCurrency, setMonthlyGoalCurrency] = useState<Currency>(
    settings.monthlyGoalCurrency ?? "EUR"
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [tgStatus, setTgStatus] = useState<{
    hasBotToken: boolean;
    hasChatId: boolean;
    hasThreadId: boolean;
    hasCronSecret: boolean;
    botUsername: string | null;
  } | null>(null);
  const [tgNotice, setTgNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [tgBusy, setTgBusy] = useState<string | null>(null);

  async function loadTelegramStatus() {
    try {
      const res = await fetch("/api/telegram/register", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        hasBotToken: boolean;
        hasChatId: boolean;
        hasThreadId: boolean;
        hasCronSecret: boolean;
        botUsername: string | null;
      };
      setTgStatus(data);
    } catch {
      // ignore
    }
  }

  async function runTelegramAction(action: "register" | "test" | "digest") {
    setTgBusy(action);
    setTgNotice(null);
    try {
      const res = await fetch("/api/telegram/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        setTgNotice({ type: "err", text: data.error || "Помилка Telegram API" });
      } else {
        setTgNotice({ type: "ok", text: data.message || "Готово" });
        await loadTelegramStatus();
      }
    } catch {
      setTgNotice({ type: "err", text: "Мережева помилка" });
    } finally {
      setTgBusy(null);
    }
  }

  function handleSubmit(formData: FormData) {
    setError(null);
    formData.set("isKleinunternehmer", String(isKleinunternehmer));
    formData.set("digestEnabled", String(digestEnabled));
    formData.set("digestTimezone", digestTimezone);
    formData.set("shootReminderEnabled", String(shootReminderEnabled));
    formData.set("shootReminderHoursBefore", shootReminderHoursBefore);
    formData.set("logoUrl", logoUrl);
    formData.set("brandColor", brandColor);
    formData.set("monthlyGoalCurrency", monthlyGoalCurrency);
    startTransition(async () => {
      const res = await updateStudioSettingsAction(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setIsKleinunternehmer(settings.isKleinunternehmer);
          setDigestEnabled(settings.digestEnabled);
          setDigestTimezone(settings.digestTimezone);
          setShootReminderEnabled(settings.shootReminderEnabled);
          setShootReminderHoursBefore(String(settings.shootReminderHoursBefore));
          setLogoUrl(settings.logoUrl ?? "");
          setBrandColor(settings.brandColor || "#18181b");
          setMonthlyGoalCurrency(settings.monthlyGoalCurrency ?? "EUR");
          setError(null);
          setTgNotice(null);
          void loadTelegramStatus();
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <Settings className="h-4 w-4" />
          <span>Реквізити та інтеграції</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            <span>{uk.financesPage.studioSettingsTitle}</span>
          </DialogTitle>
        </DialogHeader>

        <form action={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="st-business">Назва студії / ФОП *</Label>
              <Input
                id="st-business"
                name="businessName"
                required
                defaultValue={settings.businessName}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-owner">Ім’я власника</Label>
              <Input
                id="st-owner"
                name="ownerName"
                defaultValue={settings.ownerName ?? ""}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="st-address">Адреса (для інвойсу)</Label>
            <Input
              id="st-address"
              name="address"
              defaultValue={settings.address ?? ""}
              placeholder="Musterstraße 12, 50667 Köln"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="st-tax">Steuernummer / ЄДРПОУ</Label>
              <Input
                id="st-tax"
                name="taxId"
                defaultValue={settings.taxId ?? ""}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-email">Email</Label>
              <Input
                id="st-email"
                name="email"
                type="email"
                defaultValue={settings.email ?? ""}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-phone">Телефон</Label>
              <Input
                id="st-phone"
                name="phone"
                defaultValue={settings.phone ?? ""}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-lg border bg-muted/40 p-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="st-iban">IBAN (для SEPA QR в інвойсі)</Label>
              <Input
                id="st-iban"
                name="iban"
                defaultValue={settings.iban ?? ""}
                placeholder="DE89 3704 0044 0532 0130 00"
                className="bg-background font-mono text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-bic">BIC / SWIFT</Label>
              <Input
                id="st-bic"
                name="bic"
                defaultValue={settings.bic ?? ""}
                placeholder="COBADEFFXXX"
                className="bg-background font-mono text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="st-inv-num">Наступний № інвойсу</Label>
              <Input
                id="st-inv-num"
                name="nextInvoiceNumber"
                type="number"
                min="1"
                defaultValue={settings.nextInvoiceNumber}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-webhook">
                Webhook Secret (`POST /api/webhooks/leads`)
              </Label>
              <Input
                id="st-webhook"
                name="webhookSecret"
                defaultValue={settings.webhookSecret ?? ""}
                placeholder="Секретний ключ для заявок із сайту"
                className="font-mono text-xs"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isKleinunternehmer}
              onChange={(e) => setIsKleinunternehmer(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300"
            />
            <span>Kleinunternehmerregelung (§ 19 UStG — без ПДВ)</span>
          </label>

          <div className="space-y-3 rounded-lg border bg-muted/40 p-3.5">
            <p className="text-sm font-medium">Розклад дайджесту та нагадувань</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm sm:col-span-2">
                <input
                  type="checkbox"
                  checked={digestEnabled}
                  onChange={(e) => setDigestEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-300"
                />
                <span>Щоденний дайджест у Telegram</span>
              </label>

              <div className="space-y-1">
                <Label htmlFor="st-digest-time">Час дайджесту</Label>
                <Input
                  id="st-digest-time"
                  name="digestTime"
                  type="time"
                  defaultValue={settings.digestTime}
                  className="bg-background font-mono text-sm"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="st-digest-tz">Часовий пояс</Label>
                <select
                  id="st-digest-tz"
                  value={digestTimezone}
                  onChange={(e) => setDigestTimezone(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value="Europe/Berlin">Europe/Berlin (CET/CEST)</option>
                  <option value="Europe/Kyiv">Europe/Kyiv (EET/EEST)</option>
                  <option value="Europe/Warsaw">Europe/Warsaw (CET/CEST)</option>
                  <option value="Europe/London">Europe/London (GMT/BST)</option>
                  <option value="UTC">UTC</option>
                </select>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={shootReminderEnabled}
                  onChange={(e) => setShootReminderEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-300"
                />
                <span>Нагадування перед зйомкою</span>
              </label>

              <div className="space-y-1">
                <Label htmlFor="st-remind-hours">За скільки годин до старту</Label>
                <select
                  id="st-remind-hours"
                  value={shootReminderHoursBefore}
                  onChange={(e) => setShootReminderHoursBefore(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value="1">За 1 годину</option>
                  <option value="2">За 2 години</option>
                  <option value="3">За 3 години</option>
                  <option value="6">За 6 годин</option>
                  <option value="12">За 12 годин</option>
                  <option value="24">За 24 години (за добу)</option>
                  <option value="48">За 48 годин (за 2 доби)</option>
                </select>
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Тихі години: 21:30–08:00 (вночі бот не турбує; при погодинному cron нагадує про завтрашні зйомки ввечері 18:00–21:30). Також можна змінити командами{" "}
              <span className="font-mono">/digest 09:30</span> або{" "}
              <span className="font-mono">/remind 3</span>.
            </p>
          </div>

          <div className="space-y-3 rounded-lg border bg-muted/40 p-3.5">
            <p className="text-sm font-medium">Брендинг та ціль місяця</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="st-brand-color" className="text-xs">
                  Акцентний колір бренду
                </Label>
                <div className="flex items-center gap-2">
                  <input
                    id="st-brand-color"
                    type="color"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    className="h-9 w-12 cursor-pointer rounded border bg-background p-0.5"
                  />
                  <Input
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    className="h-9 bg-background font-mono text-xs"
                    placeholder="#18181b"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="st-goal" className="text-xs">
                  Фінансова ціль місяця (дохід)
                </Label>
                <div className="flex gap-1.5">
                  <Input
                    id="st-goal"
                    name="monthlyGoal"
                    type="number"
                    step="10"
                    min="0"
                    defaultValue={settings.monthlyGoal ?? ""}
                    placeholder="3000"
                    className="h-9 bg-background font-mono text-xs"
                  />
                  <select
                    value={monthlyGoalCurrency}
                    onChange={(e) =>
                      setMonthlyGoalCurrency(e.target.value as Currency)
                    }
                    className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    <option value="EUR">EUR</option>
                    <option value="UAH">UAH</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="st-logo" className="text-xs">
                Логотип студії (URL або PNG/JPG до 250 КБ — для інвойсів і Magic Links)
              </Label>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Input
                  id="st-logo"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://... або завантажте файл"
                  className="h-9 flex-1 bg-background text-xs"
                />
                <Input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (file.size > 260_000) {
                      setError("Логотип має бути до 250 КБ");
                      return;
                    }
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === "string") {
                        setLogoUrl(reader.result);
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                  className="h-9 w-full cursor-pointer bg-background text-xs sm:w-52"
                />
              </div>
            </div>
          </div>

          {error ? <p className="text-xs text-destructive">{error}</p> : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              {uk.common.cancel}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? uk.common.saving : uk.common.save}
            </Button>
          </DialogFooter>
        </form>

        <div className="mt-2 space-y-3 rounded-lg border bg-muted/40 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Bot className="h-4 w-4 text-muted-foreground" />
              <span>Telegram-бот (спільна група)</span>
            </div>
            {tgStatus ? (
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <Badge variant={tgStatus.hasBotToken ? "default" : "secondary"}>
                  {tgStatus.hasBotToken ? "Token ✓" : "Немає Token"}
                </Badge>
                <Badge variant={tgStatus.hasChatId ? "default" : "secondary"}>
                  {tgStatus.hasChatId ? "Chat ID ✓" : "Немає Chat ID"}
                </Badge>
                {tgStatus.hasThreadId ? <Badge variant="outline">Topic ✓</Badge> : null}
              </div>
            ) : null}
          </div>

          <p className="text-xs text-muted-foreground">
            Додайте бота в спільну групу з контент-ботом, вимкніть Group Privacy у{" "}
            <span className="font-mono">@BotFather</span> (або використовуйте{" "}
            <span className="font-mono">/today</span>,{" "}
            <span className="font-mono">/shoot</span>) і виконайте{" "}
            <span className="font-mono">/chatid</span>, щоб отримати ID.
          </p>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={tgBusy !== null}
              onClick={() => void runTelegramAction("register")}
            >
              {tgBusy === "register" ? "Підключення..." : "Підключити Webhook"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={tgBusy !== null}
              onClick={() => void runTelegramAction("test")}
              className="gap-1.5"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{tgBusy === "test" ? "Надсилання..." : "Тест у групу"}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={tgBusy !== null}
              onClick={() => void runTelegramAction("digest")}
            >
              {tgBusy === "digest" ? "Надсилання..." : "Тест дайджесту"}
            </Button>
          </div>

            {tgNotice ? (
            <p
              className={
                tgNotice.type === "ok"
                  ? "text-xs text-emerald-700 dark:text-emerald-400"
                  : "text-xs text-destructive"
              }
            >
              {tgNotice.text}
            </p>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function FinancesWorkspace({
  shoots,
  expenses,
  studioSettings,
}: {
  shoots: FinanceShootRow[];
  expenses: FinanceExpenseRow[];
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
      const paid = s.isFullyPaid ? s.price : s.isDepositPaid ? s.deposit : 0;
      const due = Math.max(0, s.price - paid);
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
      rev[s.currency] += s.price;
      for (const c of s.crewFees) {
        crew[c.currency] += c.fee;
      }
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
  }, [periodShoots, expenses, period]);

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
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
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

          <StudioSettingsDialog settings={studioSettings} />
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
        </TabsList>

        <TabsContent value="overview" className="space-y-6">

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
                            <span>PDF</span>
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
      </Tabs>
    </div>
  );
}
