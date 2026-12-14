"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import {
  Bell,
  Bot,
  Building2,
  Clock,
  Globe,
  Link2,
  MoonStar,
  Palette,
  Plus,
  Save,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { Currency } from "@prisma/client";
import { updateStudioSettingsAction } from "@/app/actions/studio";
import { parsePublicLinks, type PublicCustomLink } from "@/lib/public-availability";
import { FOP_GROUP_LABELS } from "@/lib/tax-calculator";
import { CopyLinkButton } from "@/components/shared/copy-link-button";
import { TimezoneSelect } from "@/components/shared/timezone-select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { uk } from "@/lib/i18n/uk";
import { cn } from "@/lib/utils";
import {
  POPULAR_STUDIO_TIMEZONES,
  getAllTimeZoneGroups,
  isValidIanaTimeZone,
  setRuntimeStudioTimezone,
} from "@/lib/timezone";

export interface StudioSettingsFullValues {
  studioSlug: string;
  calendarToken: string;
  businessName: string;
  ownerName: string | null;
  address: string | null;
  taxId: string | null;
  iban: string | null;
  bic: string | null;
  invoiceLocale: "de" | "uk";
  bankName: string | null;
  mfo: string | null;
  fopGroupNote: string | null;
  fopGroup: string;
  fopIncludeEsv: boolean;
  paymentUrl: string | null;
  email: string | null;
  phone: string | null;
  isKleinunternehmer: boolean;
  nextInvoiceNumber: number;
  webhookSecret: string | null;
  telegramChatId: string | null;
  telegramThreadId: number | null;
  digestEnabled: boolean;
  digestTime: string;
  digestTimezone: string;
  shootReminderEnabled: boolean;
  shootReminderHoursBefore: number;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  eveningReminderStart: string;
  deliveryReminderEnabled: boolean;
  deliveryReminderDaysBefore: number;
  crewReminderDaysBefore: number;
  birthdayReminderEnabled: boolean;
  birthdayReminderDaysBefore: number;
  logoUrl: string | null;
  brandColor: string;
  monthlyGoal: number | null;
  monthlyGoalCurrency: Currency;
  publicCardEnabled: boolean;
  showPublicAvailability: boolean;
  publicLeadDaysBuffer: number;
  publicBioUk: string | null;
  publicBioDe: string | null;
  publicBioEn: string | null;
  publicInstagram: string | null;
  publicTelegram: string | null;
  publicWhatsapp: string | null;
  publicWebsite: string | null;
  publicLinksJson: string | null;
  impressumText: string | null;
  privacyPolicyUrl: string | null;
}

const CUSTOM_TZ_OPTION = "__custom__";

export function SettingsWorkspace({
  settings,
}: {
  settings: StudioSettingsFullValues;
}) {
  const isPresetTz =
    POPULAR_STUDIO_TIMEZONES.some((item) => item.value === settings.digestTimezone) ||
    getAllTimeZoneGroups().some((group) =>
      group.zones.some((z) => z.value === settings.digestTimezone)
    );
  const [selectedTzOption, setSelectedTzOption] = useState<string>(
    isPresetTz ? settings.digestTimezone : CUSTOM_TZ_OPTION
  );
  const [customTz, setCustomTz] = useState<string>(
    isPresetTz ? "" : settings.digestTimezone
  );

  const [digestEnabled, setDigestEnabled] = useState(settings.digestEnabled);
  const [digestTime, setDigestTime] = useState(settings.digestTime);
  const [shootReminderEnabled, setShootReminderEnabled] = useState(
    settings.shootReminderEnabled
  );
  const [shootReminderHoursBefore, setShootReminderHoursBefore] = useState(
    String(settings.shootReminderHoursBefore)
  );
  const [quietHoursEnabled, setQuietHoursEnabled] = useState(
    settings.quietHoursEnabled
  );
  const [quietHoursStart, setQuietHoursStart] = useState(
    settings.quietHoursStart
  );
  const [quietHoursEnd, setQuietHoursEnd] = useState(settings.quietHoursEnd);
  const [eveningReminderStart, setEveningReminderStart] = useState(
    settings.eveningReminderStart
  );
  const [deliveryReminderEnabled, setDeliveryReminderEnabled] = useState(
    settings.deliveryReminderEnabled
  );
  const [deliveryReminderDaysBefore, setDeliveryReminderDaysBefore] = useState(
    String(settings.deliveryReminderDaysBefore)
  );
  const [crewReminderDaysBefore, setCrewReminderDaysBefore] = useState(
    String(settings.crewReminderDaysBefore)
  );
  const [birthdayReminderEnabled, setBirthdayReminderEnabled] = useState(
    settings.birthdayReminderEnabled
  );
  const [birthdayReminderDaysBefore, setBirthdayReminderDaysBefore] = useState(
    String(settings.birthdayReminderDaysBefore)
  );

  const [isKleinunternehmer, setIsKleinunternehmer] = useState(
    settings.isKleinunternehmer
  );
  const [invoiceLocale, setInvoiceLocale] = useState<"de" | "uk">(
    settings.invoiceLocale === "uk" ? "uk" : "de"
  );
  const [fopGroup, setFopGroup] = useState<string>(settings.fopGroup || "NONE");
  const [fopIncludeEsv, setFopIncludeEsv] = useState<boolean>(
    settings.fopIncludeEsv
  );
  const [publicCardEnabled, setPublicCardEnabled] = useState<boolean>(
    settings.publicCardEnabled
  );
  const [showPublicAvailability, setShowPublicAvailability] = useState<boolean>(
    settings.showPublicAvailability
  );
  const [publicLinks, setPublicLinks] = useState<PublicCustomLink[]>(() =>
    parsePublicLinks(settings.publicLinksJson)
  );
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl ?? "");
  const [brandColor, setBrandColor] = useState(settings.brandColor || "#FF6600");
  const [monthlyGoalCurrency, setMonthlyGoalCurrency] = useState<Currency>(
    settings.monthlyGoalCurrency ?? "EUR"
  );

  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState<Date>(() => new Date());

  const [tgStatus, setTgStatus] = useState<{
    hasBotToken: boolean;
    hasChatId: boolean;
    hasThreadId: boolean;
    hasCronSecret: boolean;
    botUsername: string | null;
  } | null>(null);
  const [tgNotice, setTgNotice] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [tgBusy, setTgBusy] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNowTick(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    async function loadTg() {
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
    void loadTg();
  }, []);

  const effectiveTimezone =
    selectedTzOption === CUSTOM_TZ_OPTION
      ? customTz.trim() || "Europe/Berlin"
      : selectedTzOption;

  const liveZonePreview = useMemo(() => {
    if (!isValidIanaTimeZone(effectiveTimezone)) {
      return "Невідомий IANA часовий пояс";
    }
    try {
      return new Intl.DateTimeFormat("uk-UA", {
        timeZone: effectiveTimezone,
        weekday: "short",
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }).format(nowTick);
    } catch {
      return "—";
    }
  }, [effectiveTimezone, nowTick]);

  async function runTelegramAction(action: "register" | "test" | "digest") {
    setTgBusy(action);
    setTgNotice(null);
    try {
      const res = await fetch("/api/telegram/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setTgNotice({ type: "err", text: data.error || "Помилка Telegram API" });
      } else {
        setTgNotice({ type: "ok", text: data.message || "Готово" });
      }
    } catch {
      setTgNotice({ type: "err", text: "Мережева помилка" });
    } finally {
      setTgBusy(null);
    }
  }

  function handleSubmit(formData: FormData) {
    setError(null);
    setSavedNotice(null);

    if (!isValidIanaTimeZone(effectiveTimezone)) {
      setError("Вкажіть коректний IANA часовий пояс (напр. Europe/Kyiv або Europe/Berlin).");
      return;
    }

    formData.set("digestEnabled", String(digestEnabled));
    formData.set("digestTime", digestTime);
    formData.set("digestTimezone", effectiveTimezone);
    formData.set("shootReminderEnabled", String(shootReminderEnabled));
    formData.set("shootReminderHoursBefore", shootReminderHoursBefore);
    formData.set("quietHoursEnabled", String(quietHoursEnabled));
    formData.set("quietHoursStart", quietHoursStart);
    formData.set("quietHoursEnd", quietHoursEnd);
    formData.set("eveningReminderStart", eveningReminderStart);
    formData.set("deliveryReminderEnabled", String(deliveryReminderEnabled));
    formData.set("deliveryReminderDaysBefore", deliveryReminderDaysBefore);
    formData.set("crewReminderDaysBefore", crewReminderDaysBefore);
    formData.set("birthdayReminderEnabled", String(birthdayReminderEnabled));
    formData.set("birthdayReminderDaysBefore", birthdayReminderDaysBefore);
    formData.set("isKleinunternehmer", String(isKleinunternehmer));
    formData.set("invoiceLocale", invoiceLocale);
    formData.set("fopGroup", fopGroup);
    formData.set("fopIncludeEsv", String(fopIncludeEsv));
    formData.set("publicCardEnabled", String(publicCardEnabled));
    formData.set("showPublicAvailability", String(showPublicAvailability));
    formData.set(
      "publicLinksJson",
      JSON.stringify(
        publicLinks.filter((item) => item.url.trim().length > 0).slice(0, 6)
      )
    );
    formData.set("logoUrl", logoUrl);
    formData.set("brandColor", brandColor);
    formData.set("monthlyGoalCurrency", monthlyGoalCurrency);

    startTransition(async () => {
      const res = await updateStudioSettingsAction(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setRuntimeStudioTimezone(effectiveTimezone);
      setSavedNotice(
        `Налаштування збережено. Часовий пояс студії: ${effectiveTimezone}`
      );
    });
  }

  return (
    <form action={handleSubmit} className="space-y-6">
      <div className="flex flex-col gap-3 border-b pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-muted-foreground">
            Конфігурація студії · Локація · Сповіщення
          </p>
          <h1 className="font-display text-2xl font-light tracking-tight sm:text-3xl">
            Налаштування
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Часовий пояс, тихі години, правила нагадувань про зйомки та дедлайни, реквізити й інтеграції.
          </p>
        </div>

        <Button type="submit" disabled={isPending} className="gap-2">
          <Save className="h-4 w-4" />
          <span>{isPending ? uk.common.saving : "Зберегти зміни"}</span>
        </Button>
      </div>

      {savedNotice ? (
        <div className="border border-emerald-600/40 bg-emerald-600/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300">
          {savedNotice}
        </div>
      ) : null}
      {error ? (
        <div className="border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      {/* SECTION 1: TIMEZONE & SCHEDULE */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg font-light">
              <Globe className="h-5 w-5 text-primary" />
              <span>Часовий пояс студії</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="st-tz-select">Локація / часовий пояс</Label>
              <TimezoneSelect
                id="st-tz-select"
                value={selectedTzOption}
                onChange={setSelectedTzOption}
                includeCustomOption
                customOptionValue={CUSTOM_TZ_OPTION}
              />
            </div>

            {selectedTzOption === CUSTOM_TZ_OPTION ? (
              <div className="space-y-1.5">
                <Label htmlFor="st-tz-custom">IANA назва поясу</Label>
                <Input
                  id="st-tz-custom"
                  value={customTz}
                  onChange={(e) => setCustomTz(e.target.value)}
                  placeholder="Напр. Europe/Kyiv, America/Chicago, Asia/Tokyo"
                  className="font-mono text-sm"
                />
              </div>
            ) : null}

            <div className="flex items-center justify-between border bg-muted/40 px-3.5 py-2.5 text-xs">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Clock className="h-3.5 w-3.5 text-primary" />
                <span>Зараз у вибраному поясі:</span>
              </span>
              <span className="font-mono font-medium text-foreground">
                {liveZonePreview}
              </span>
            </div>

            <p className="text-xs text-muted-foreground">
              У цьому поясі інтерпретується час початку зйомок, відображається календар, розклад для клієнтів і команди, а також працюють усі нагадування та тихі години.
            </p>
          </CardContent>
        </Card>

        {/* QUIET HOURS & EVENING PREVIEW */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg font-light">
              <MoonStar className="h-5 w-5 text-primary" />
              <span>Тихі години та вечірній анонс</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
              <input
                type="checkbox"
                checked={quietHoursEnabled}
                onChange={(e) => setQuietHoursEnabled(e.target.checked)}
                className="h-4 w-4"
              />
              <span>Увімкнути тихі години (нічний режим без нагадувань)</span>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="st-quiet-start" className="text-xs">
                  Початок тиші (вечір)
                </Label>
                <Input
                  id="st-quiet-start"
                  type="time"
                  value={quietHoursStart}
                  onChange={(e) => setQuietHoursStart(e.target.value)}
                  disabled={!quietHoursEnabled}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="st-quiet-end" className="text-xs">
                  Кінець тиші (ранок)
                </Label>
                <Input
                  id="st-quiet-end"
                  type="time"
                  value={quietHoursEnd}
                  onChange={(e) => setQuietHoursEnd(e.target.value)}
                  disabled={!quietHoursEnabled}
                />
              </div>
            </div>

            <div className="space-y-1.5 border-t pt-3">
              <Label htmlFor="st-evening-start" className="text-xs">
                З котрої години нагадувати ввечері про завтрашні зйомки
              </Label>
              <Input
                id="st-evening-start"
                type="time"
                value={eveningReminderStart}
                onChange={(e) => setEveningReminderStart(e.target.value)}
                className="max-w-44"
              />
              <p className="text-[11px] text-muted-foreground">
                У проміжку від <strong>{eveningReminderStart}</strong> до{" "}
                <strong>{quietHoursEnabled ? quietHoursStart : "півночі"}</strong>{" "}
                бот заздалегідь попереджає про всі зйомки завтрашнього дня, а в тихі години спить і нікого не будить.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* SECTION 2: REMINDERS & TELEGRAM */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg font-light">
            <Bell className="h-5 w-5 text-primary" />
            <span>Правила попереджень, дедлайни та Telegram</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {/* Daily Digest */}
            <div className="space-y-2 border p-3.5">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={digestEnabled}
                  onChange={(e) => setDigestEnabled(e.target.checked)}
                  className="h-4 w-4"
                />
                <span>Щоденний дайджест</span>
              </label>
              <div className="space-y-1">
                <Label htmlFor="st-digest-time" className="text-xs text-muted-foreground">
                  Час ранкового дайджесту
                </Label>
                <Input
                  id="st-digest-time"
                  type="time"
                  value={digestTime}
                  onChange={(e) => setDigestTime(e.target.value)}
                  disabled={!digestEnabled}
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Включає зйомки сьогодні, план на завтра, дедлайни й CRM контакти.
              </p>
            </div>

            {/* Shoot Reminder */}
            <div className="space-y-2 border p-3.5">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={shootReminderEnabled}
                  onChange={(e) => setShootReminderEnabled(e.target.checked)}
                  className="h-4 w-4"
                />
                <span>Попередження про зйомку</span>
              </label>
              <div className="space-y-1">
                <Label htmlFor="st-remind-hours" className="text-xs text-muted-foreground">
                  За скільки годин до старту
                </Label>
                <select
                  id="st-remind-hours"
                  value={shootReminderHoursBefore}
                  onChange={(e) => setShootReminderHoursBefore(e.target.value)}
                  disabled={!shootReminderEnabled}
                  className="flex h-9 w-full border border-input bg-background px-2.5 text-sm"
                >
                  <option value="1">За 1 годину</option>
                  <option value="2">За 2 години</option>
                  <option value="3">За 3 години</option>
                  <option value="6">За 6 годин</option>
                  <option value="12">За 12 годин</option>
                  <option value="24">За 24 години (за добу)</option>
                  <option value="48">За 48 годин (за 2 доби)</option>
                  <option value="72">За 72 години (за 3 доби)</option>
                </select>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Поза тихими годинами (+ автоматичний анонс завтрашніх зйомок увечері).
              </p>
            </div>

            {/* Delivery Deadline */}
            <div className="space-y-2 border p-3.5">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={deliveryReminderEnabled}
                  onChange={(e) => setDeliveryReminderEnabled(e.target.checked)}
                  className="h-4 w-4"
                />
                <span>Дедлайн здачі результату</span>
              </label>
              <div className="space-y-1">
                <Label htmlFor="st-delivery-days" className="text-xs text-muted-foreground">
                  За скільки днів попереджати
                </Label>
                <select
                  id="st-delivery-days"
                  value={deliveryReminderDaysBefore}
                  onChange={(e) => setDeliveryReminderDaysBefore(e.target.value)}
                  disabled={!deliveryReminderEnabled}
                  className="flex h-9 w-full border border-input bg-background px-2.5 text-sm"
                >
                  <option value="0">У день здачі (0 дн)</option>
                  <option value="1">За 1 день</option>
                  <option value="2">За 2 дні</option>
                  <option value="3">За 3 дні</option>
                  <option value="5">За 5 днів</option>
                  <option value="7">За 7 днів (за тиждень)</option>
                  <option value="14">За 14 днів</option>
                </select>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Відображається в дайджесті та при команді <span className="font-mono">/deadlines</span>.
              </p>
            </div>

            {/* Crew Confirmation */}
            <div className="space-y-2 border p-3.5">
              <p className="text-sm font-medium">Підтвердження команди</p>
              <div className="space-y-1">
                <Label htmlFor="st-crew-days" className="text-xs text-muted-foreground">
                  За скільки днів до зйомки перевіряти
                </Label>
                <select
                  id="st-crew-days"
                  value={crewReminderDaysBefore}
                  onChange={(e) => setCrewReminderDaysBefore(e.target.value)}
                  className="flex h-9 w-full border border-input bg-background px-2.5 text-sm"
                >
                  <option value="1">За 1 день</option>
                  <option value="2">За 2 дні</option>
                  <option value="3">За 3 дні</option>
                  <option value="5">За 5 днів</option>
                  <option value="7">За 7 днів</option>
                </select>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Підсвічує підрядників, які ще не підтвердили виїзд через Call Sheet.
              </p>
            </div>

            {/* Client Birthdays */}
            <div className="space-y-2 border p-3.5 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={birthdayReminderEnabled}
                    onChange={(e) => setBirthdayReminderEnabled(e.target.checked)}
                    className="h-4 w-4"
                  />
                  <span>Нагадування про дні народження клієнтів</span>
                </label>
                <select
                  value={birthdayReminderDaysBefore}
                  onChange={(e) => setBirthdayReminderDaysBefore(e.target.value)}
                  disabled={!birthdayReminderEnabled}
                  className="flex h-8 border border-input bg-background px-2.5 text-xs"
                >
                  <option value="0">У день народження (0 дн)</option>
                  <option value="1">За 1 день</option>
                  <option value="3">За 3 дні</option>
                  <option value="7">За 7 днів</option>
                </select>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Нагадує в Telegram та на Дашборді про клієнтів, у яких скоро день народження (зручно надіслати привітання або сертифікат).
              </p>
            </div>
          </div>

          {/* Telegram Bot Bar */}
          <div className="space-y-3 border bg-muted/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Bot className="h-4 w-4 text-primary" />
                <span>Telegram-бот (спільна група та команди)</span>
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
                  {tgStatus.hasCronSecret ? <Badge variant="outline">Cron Secret ✓</Badge> : null}
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="st-tg-chat" className="text-xs">
                  Telegram Chat ID студії (опціонально)
                </Label>
                <Input
                  id="st-tg-chat"
                  name="telegramChatId"
                  defaultValue={settings.telegramChatId ?? ""}
                  placeholder="Напр. -1001234567890"
                  className="h-8 font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="st-tg-thread" className="text-xs">
                  Telegram Topic / Thread ID (якщо група з гілками)
                </Label>
                <Input
                  id="st-tg-thread"
                  name="telegramThreadId"
                  type="number"
                  min={1}
                  defaultValue={settings.telegramThreadId ?? ""}
                  placeholder="Напр. 14"
                  className="h-8 font-mono text-xs"
                />
              </div>
            </div>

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
                {tgBusy === "digest" ? "Надсилання..." : "Тест дайджесту зараз"}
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
        </CardContent>
      </Card>

      {/* SECTION 3: STUDIO DETAILS & INVOICING */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg font-light">
              <Building2 className="h-5 w-5 text-primary" />
              <span>Реквізити студії та інвойси</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                  placeholder="Dmytro Bartosh"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="st-address">Юридична адреса</Label>
              <Textarea
                id="st-address"
                name="address"
                rows={2}
                defaultValue={settings.address ?? ""}
                placeholder="Musterstraße 12, 50667 Köln"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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

            <div className="space-y-2 border border-border bg-secondary/40 p-3">
              <Label>Формат та мова рахунків-фактур (PDF)</Label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setInvoiceLocale("uk")}
                  className={cn(
                    "border px-3 py-2 text-left text-xs transition-colors",
                    invoiceLocale === "uk"
                      ? "border-primary bg-primary/10 font-medium text-foreground"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  )}
                >
                  <div>Україна (Українська)</div>
                  <div className="mt-0.5 text-[11px] font-normal text-muted-foreground">
                    НБУ QR (Monobank, Приват24), ФОП, ЄДРПОУ, грн/₴
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setInvoiceLocale("de")}
                  className={cn(
                    "border px-3 py-2 text-left text-xs transition-colors",
                    invoiceLocale === "de"
                      ? "border-primary bg-primary/10 font-medium text-foreground"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  )}
                >
                  <div>Німеччина / ЄС (Deutsch)</div>
                  <div className="mt-0.5 text-[11px] font-normal text-muted-foreground">
                    SEPA GiroCode QR, § 19 UStG, EUR
                  </div>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="st-iban">
                  {invoiceLocale === "uk"
                    ? "IBAN (UA... для НБУ QR — Монобанк, Приват24)"
                    : "IBAN (для SEPA / НБУ QR в інвойсі)"}
                </Label>
                <Input
                  id="st-iban"
                  name="iban"
                  defaultValue={settings.iban ?? ""}
                  placeholder={
                    invoiceLocale === "uk"
                      ? "UA213220010000026007233566001"
                      : "DE69 1001 1001 2241 6473 29"
                  }
                  className="font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="st-bic">BIC / SWIFT</Label>
                <Input
                  id="st-bic"
                  name="bic"
                  defaultValue={settings.bic ?? ""}
                  placeholder={invoiceLocale === "uk" ? "UNJSUAUKXXX" : "NTSBDEB1XXX"}
                  className="font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="st-bank">Назва банку (Monobank / ПриватБанк)</Label>
                <Input
                  id="st-bank"
                  name="bankName"
                  defaultValue={settings.bankName ?? ""}
                  placeholder="АТ «УНІВЕРСАЛ БАНК» (Monobank) або АТ КБ «ПРИВАТБАНК»"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="st-mfo">МФО / Код банку (опц.)</Label>
                <Input
                  id="st-mfo"
                  name="mfo"
                  defaultValue={settings.mfo ?? ""}
                  placeholder="322001"
                  className="font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="st-fop">Статус оподаткування (рядок в інвойс)</Label>
                <Input
                  id="st-fop"
                  name="fopGroupNote"
                  defaultValue={settings.fopGroupNote ?? ""}
                  placeholder="ФОП 3-тя група, єдиний податок 5% (без ПДВ)"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="st-payurl">
                  Посилання на онлайн-оплату (Монобанка / MonoPay / LiqPay)
                </Label>
                <Input
                  id="st-payurl"
                  name="paymentUrl"
                  type="url"
                  defaultValue={settings.paymentUrl ?? ""}
                  placeholder="https://send.monobank.ua/jar/..."
                  className="font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 border bg-secondary/30 p-3 sm:grid-cols-2 sm:items-center">
              <div className="space-y-1">
                <Label htmlFor="st-fop-group" className="text-xs">
                  Калькулятор податкового резерву ФОП (UA у «Фінансах»)
                </Label>
                <select
                  id="st-fop-group"
                  value={fopGroup}
                  onChange={(e) => setFopGroup(e.target.value)}
                  className="h-9 w-full border border-input bg-background px-2.5 text-xs"
                >
                  {Object.entries(FOP_GROUP_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex cursor-pointer items-center gap-2 pt-3 text-xs">
                <input
                  type="checkbox"
                  checked={fopIncludeEsv}
                  onChange={(e) => setFopIncludeEsv(e.target.checked)}
                  className="h-4 w-4"
                />
                <span>Включати місячний ЄСВ (1 902,34 ₴) у розрахунок резерву</span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="st-inv">Наступний № інвойсу</Label>
                <Input
                  id="st-inv"
                  name="nextInvoiceNumber"
                  type="number"
                  min={1}
                  defaultValue={settings.nextInvoiceNumber}
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 pt-5 text-sm">
                <input
                  type="checkbox"
                  checked={isKleinunternehmer}
                  onChange={(e) => setIsKleinunternehmer(e.target.checked)}
                  className="h-4 w-4"
                />
                <span>
                  {invoiceLocale === "uk"
                    ? "Без ПДВ (єдиний податок / Kleinunternehmer)"
                    : "Kleinunternehmer (§ 19 UStG — без ПДВ)"}
                </span>
              </label>
            </div>
          </CardContent>
        </Card>

        {/* SECTION 4: BRANDING, GOALS, WEBHOOKS & BRIEF LINKS */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg font-light">
                <Palette className="h-5 w-5 text-primary" />
                <span>Брендинг та фінансова ціль</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="st-brand-color">Акцентний колір бренду</Label>
                  <div className="flex items-center gap-2">
                    <input
                      id="st-brand-color"
                      type="color"
                      value={brandColor}
                      onChange={(e) => setBrandColor(e.target.value)}
                      className="h-9 w-12 cursor-pointer border bg-background p-0.5"
                    />
                    <Input
                      value={brandColor}
                      onChange={(e) => setBrandColor(e.target.value)}
                      className="h-9 bg-background font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="st-goal">Фінансова ціль місяця</Label>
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
                      className="h-9 border border-input bg-background px-2 text-xs"
                    >
                      <option value="EUR">EUR</option>
                      <option value="UAH">UAH</option>
                      <option value="USD">USD</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="st-logo">
                  Логотип студії (URL або PNG/JPG до 250 КБ)
                </Label>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Input
                    id="st-logo"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                    placeholder="https://... (порожньо = логотип BARTOSH v2)"
                    className="h-9 flex-1 text-xs"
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
                    className="h-9 w-full cursor-pointer text-xs sm:w-48"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg font-light">
                <Link2 className="h-5 w-5 text-primary" />
                <span>Webhook, Бріфи та Cron</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="st-webhook">
                  Webhook Secret (<span className="font-mono">POST /api/webhooks/leads</span>)
                </Label>
                <Input
                  id="st-webhook"
                  name="webhookSecret"
                  defaultValue={settings.webhookSecret ?? ""}
                  placeholder="Секретний ключ для заявок з сайту"
                  className="font-mono text-xs"
                />
              </div>

              <div className="space-y-2 border-t pt-3">
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Globe className="h-3.5 w-3.5 text-primary" />
                  <span>Публічна візитівка студії (Link-in-Bio, 3 мови):</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  <CopyLinkButton
                    path={`/s/studio/${encodeURIComponent(settings.studioSlug)}?lang=uk`}
                    label="Візитівка (UA)"
                    variant="outline"
                  />
                  <CopyLinkButton
                    path={`/s/studio/${encodeURIComponent(settings.studioSlug)}?lang=de`}
                    label="Візитівка (DE)"
                    variant="outline"
                  />
                  <CopyLinkButton
                    path={`/s/studio/${encodeURIComponent(settings.studioSlug)}?lang=en`}
                    label="Візитівка (EN)"
                    variant="outline"
                  />
                </div>
              </div>

              <div className="space-y-2 border-t pt-3">
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  <span>Публічні бріфи на зйомку (завжди світла тема):</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  <CopyLinkButton
                    path={`/s/brief?studio=${encodeURIComponent(settings.studioSlug)}&lang=uk`}
                    label="Бріф (UA)"
                    variant="outline"
                  />
                  <CopyLinkButton
                    path={`/s/brief?studio=${encodeURIComponent(settings.studioSlug)}&lang=de`}
                    label="Бріф (DE)"
                    variant="outline"
                  />
                  <CopyLinkButton
                    path={`/s/brief?studio=${encodeURIComponent(settings.studioSlug)}&lang=en`}
                    label="Бріф (EN)"
                    variant="outline"
                  />
                  <CopyLinkButton
                    path={`/api/calendar/${encodeURIComponent(settings.calendarToken)}.ics`}
                    label="iCal Календар"
                    variant="outline"
                  />
                </div>
              </div>

              <div className="space-y-1 border-t pt-3 text-xs text-muted-foreground">
                <p>
                  Автоматичний Cron URL:{" "}
                  <code className="bg-muted px-1.5 py-0.5 font-mono text-foreground">
                    GET /api/cron/telegram-digest
                  </code>
                </p>
                <p>
                  Для вечірніх нагадувань о {eveningReminderStart} напередодні підключіть погодинний пінг цього URL із заголовком{" "}
                  <code className="font-mono">Authorization: Bearer &lt;CRON_SECRET&gt;</code>.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* SECTION 5: PUBLIC STUDIO CARD (LINK-IN-BIO), AVAILABILITY CALENDAR & GERMAN LEGAL */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg font-light">
            <Globe className="h-5 w-5 text-primary" />
            <span>
              Публічна візитівка (Link-in-Bio), Календар зайнятості та Impressum (UA / DE / EN)
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 gap-4 border bg-secondary/35 p-3.5 sm:grid-cols-12 sm:items-center">
            <label className="flex cursor-pointer items-start gap-2.5 text-xs sm:col-span-4">
              <input
                type="checkbox"
                checked={publicCardEnabled}
                onChange={(e) => setPublicCardEnabled(e.target.checked)}
                className="mt-0.5 h-4 w-4"
              />
              <div>
                <div className="font-medium text-foreground">
                  Увімкнути публічну візитівку студії
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Сторінка /s/studio/{settings.studioSlug} для Instagram Bio
                </div>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs sm:col-span-5">
              <input
                type="checkbox"
                checked={showPublicAvailability}
                onChange={(e) => setShowPublicAvailability(e.target.checked)}
                className="mt-0.5 h-4 w-4"
              />
              <div>
                <div className="font-medium text-foreground">
                  Показувати клієнтам календар вільних і зайнятих дат
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Якщо вимкнено — клієнт не бачить ваш графік. У розділі «Зйомки» можна ставити замочки 🔒 (заглушки зайнятості) на будь-які дні.
                </div>
              </div>
            </label>

            <div className="space-y-1 sm:col-span-3">
              <Label htmlFor="st-buffer" className="text-xs">
                Авто-заглушка найближчих днів
              </Label>
              <Input
                id="st-buffer"
                name="publicLeadDaysBuffer"
                type="number"
                min={0}
                max={60}
                defaultValue={settings.publicLeadDaysBuffer}
                className="h-8 bg-background font-mono text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="st-bio-uk">Біо / Опис студії (UA)</Label>
              <Textarea
                id="st-bio-uk"
                name="publicBioUk"
                rows={3}
                defaultValue={settings.publicBioUk ?? ""}
                placeholder="Портретна, весільна та репортажна фотографія..."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-bio-de">Bio / Studio-Beschreibung (DE)</Label>
              <Textarea
                id="st-bio-de"
                name="publicBioDe"
                rows={3}
                defaultValue={settings.publicBioDe ?? ""}
                placeholder="Portrait-, Hochzeits- & Eventfotografie in Köln, Bonn & NRW..."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-bio-en">Bio / Studio Description (EN)</Label>
              <Textarea
                id="st-bio-en"
                name="publicBioEn"
                rows={3}
                defaultValue={settings.publicBioEn ?? ""}
                placeholder="Portrait, wedding & editorial photography..."
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="st-pub-ig">Instagram</Label>
              <Input
                id="st-pub-ig"
                name="publicInstagram"
                defaultValue={settings.publicInstagram ?? ""}
                placeholder="@bartosh.photo"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-pub-tg">Telegram</Label>
              <Input
                id="st-pub-tg"
                name="publicTelegram"
                defaultValue={settings.publicTelegram ?? ""}
                placeholder="@username"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-pub-wa">WhatsApp (номер)</Label>
              <Input
                id="st-pub-wa"
                name="publicWhatsapp"
                defaultValue={settings.publicWhatsapp ?? ""}
                placeholder="+49175..."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-pub-web">Основний сайт / Портфоліо</Label>
              <Input
                id="st-pub-web"
                name="publicWebsite"
                type="url"
                defaultValue={settings.publicWebsite ?? ""}
                placeholder="https://..."
              />
            </div>
          </div>

          <div className="space-y-2.5 border p-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs">
                Кнопки-посилання у візитівці (до 6 шт.: портфоліо, прайс, відгуки)
              </Label>
              {publicLinks.length < 6 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1 text-xs"
                  onClick={() =>
                    setPublicLinks((prev) => [
                      ...prev,
                      { labelUk: "", labelDe: "", labelEn: "", url: "" },
                    ])
                  }
                >
                  <Plus className="h-3 w-3" />
                  <span>Додати кнопку</span>
                </Button>
              ) : null}
            </div>

            {publicLinks.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Додаткових кнопок поки немає — відображатимуться соцмережі та головна кнопка онлайн-запису.
              </p>
            ) : (
              <div className="space-y-2">
                {publicLinks.map((lnk, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 border bg-secondary/25 p-2 sm:grid-cols-12"
                  >
                    <Input
                      value={lnk.labelUk}
                      onChange={(e) =>
                        setPublicLinks((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, labelUk: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Назва (UA)"
                      className="h-8 bg-background text-xs sm:col-span-3"
                    />
                    <Input
                      value={lnk.labelDe}
                      onChange={(e) =>
                        setPublicLinks((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, labelDe: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Titel (DE)"
                      className="h-8 bg-background text-xs sm:col-span-3"
                    />
                    <Input
                      value={lnk.labelEn}
                      onChange={(e) =>
                        setPublicLinks((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, labelEn: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Title (EN)"
                      className="h-8 bg-background text-xs sm:col-span-2"
                    />
                    <div className="flex gap-1.5 sm:col-span-4">
                      <Input
                        value={lnk.url}
                        onChange={(e) =>
                          setPublicLinks((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, url: e.target.value } : item
                            )
                          )
                        }
                        placeholder="https://..."
                        className="h-8 flex-1 bg-background font-mono text-xs"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                        onClick={() =>
                          setPublicLinks((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 border-t pt-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="st-impressum">
                Impressum (§ 5 DDG Німеччина — якщо порожньо, генерується з реквізитів)
              </Label>
              <Textarea
                id="st-impressum"
                name="impressumText"
                rows={3}
                defaultValue={settings.impressumText ?? ""}
                placeholder="Angaben gemäß § 5 DDG: Name, Anschrift, Kontakt, Steuernummer..."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-privacy-url">
                Посилання на Datenschutzerklärung / Privacy Policy (опц.)
              </Label>
              <Input
                id="st-privacy-url"
                name="privacyPolicyUrl"
                type="url"
                defaultValue={settings.privacyPolicyUrl ?? ""}
                placeholder="https://... (якщо порожньо — відкривається вбудована DSGVO-довідка)"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end border-t pt-4">
        <Button type="submit" disabled={isPending} className="gap-2">
          <Save className="h-4 w-4" />
          <span>{isPending ? uk.common.saving : "Зберегти всі налаштування"}</span>
        </Button>
      </div>
    </form>
  );
}
