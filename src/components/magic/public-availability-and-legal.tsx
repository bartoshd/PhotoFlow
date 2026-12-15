"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ShieldCheck, Sparkles, X } from "lucide-react";
import type { BriefLang } from "@/components/magic/public-brief-form";
import { computeSunEphemeris, resolveLocationCoords } from "@/lib/sun-weather";
import { cn } from "@/lib/utils";

export interface PublicLegalInfo {
  businessName: string;
  ownerName?: string | null;
  address?: string | null;
  email?: string | null;
  phone?: string | null;
  taxId?: string | null;
  impressumText?: string | null;
  privacyPolicyUrl?: string | null;
}

const WEEKDAYS_BY_LANG: Record<BriefLang, string[]> = {
  uk: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"],
  de: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
  en: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
};

const LOCALE_TAG: Record<BriefLang, string> = {
  uk: "uk-UA",
  de: "de-DE",
  en: "en-US",
};

const CAL_COPY: Record<
  BriefLang,
  {
    legendFree: string;
    legendBusy: string;
    legendSelected: string;
    disclaimer: string;
    goldenLabel: string;
    clearDate: string;
  }
> = {
  uk: {
    legendFree: "Вільно",
    legendBusy: "Зайнято",
    legendSelected: "Обрано",
    disclaimer:
      "Це попередній запит, а не авто-бронювання: фотограф зв’яжеться з вами та підтвердить дату.",
    goldenLabel: "Золота година на цю дату",
    clearDate: "Очистити дату",
  },
  de: {
    legendFree: "Frei",
    legendBusy: "Belegt",
    legendSelected: "Ausgewählt",
    disclaimer:
      "Unverbindliche Terminanfrage: Der Fotograf prüft die Details und bestätigt Ihnen den Termin persönlich.",
    goldenLabel: "Goldene Stunde an diesem Tag",
    clearDate: "Datum zurücksetzen",
  },
  en: {
    legendFree: "Available",
    legendBusy: "Booked",
    legendSelected: "Selected",
    disclaimer:
      "Preliminary inquiry: the photographer will review your request and personally confirm the date.",
    goldenLabel: "Golden Hour on this date",
    clearDate: "Clear date",
  },
};

function buildCalendarDays(year: number, monthZero: number): Date[] {
  const first = new Date(year, monthZero, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const start = new Date(year, monthZero, 1 - startOffset);
  const out: Date[] = [];
  for (let i = 0; i < 42; i++) {
    out.push(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }
  return out;
}

function toYmd(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function PublicGoldenHourHint({
  lang,
  ymd,
  locationText,
  studioAddress,
  timeZone = "Europe/Berlin",
}: {
  lang: BriefLang;
  ymd: string;
  locationText?: string;
  studioAddress?: string | null;
  timeZone?: string;
}) {
  const sun = useMemo(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
    const pt = resolveLocationCoords({
      locationAddress: locationText,
      studioAddress,
      timeZone,
    });
    return computeSunEphemeris(ymd, pt, timeZone);
  }, [ymd, locationText, studioAddress, timeZone]);

  if (!sun?.eveningGoldenStart || !sun?.eveningGoldenEnd) return null;
  const copy = CAL_COPY[lang];

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-[4px] border border-[#E6E0D9] bg-[#F3E6DA]/60 px-2.5 py-1.5 text-xs text-[#1F1A17]">
      <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#A84300]" />
      <span>
        {copy.goldenLabel} ({sun.locationLabel}):{" "}
        <strong>
          {sun.eveningGoldenStart}–{sun.eveningGoldenEnd}
        </strong>
      </span>
    </div>
  );
}

export function PublicAvailabilityCalendar({
  lang,
  selectedYmd,
  onSelectYmd,
  todayYmd,
  busyDates,
  brandColor = "#FF6600",
  locationText,
  studioAddress,
  timeZone = "Europe/Berlin",
}: {
  lang: BriefLang;
  selectedYmd: string;
  onSelectYmd: (ymd: string) => void;
  todayYmd: string;
  busyDates: string[];
  brandColor?: string;
  locationText?: string;
  studioAddress?: string | null;
  timeZone?: string;
}) {
  const initialRef = useMemo(() => {
    const m = (selectedYmd || todayYmd).match(/^(\d{4})-(\d{2})/);
    if (m) return { year: Number(m[1]), month: Number(m[2]) - 1 };
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [selectedYmd, todayYmd]);

  const [cursor, setCursor] = useState(initialRef);
  const busySet = useMemo(() => new Set(busyDates), [busyDates]);
  const days = useMemo(
    () => buildCalendarDays(cursor.year, cursor.month),
    [cursor.year, cursor.month]
  );

  const monthTitle = useMemo(() => {
    return new Intl.DateTimeFormat(LOCALE_TAG[lang], {
      month: "long",
      year: "numeric",
    }).format(new Date(cursor.year, cursor.month, 1));
  }, [cursor.year, cursor.month, lang]);

  const copy = CAL_COPY[lang];

  function shiftMonth(delta: number) {
    const d = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
  }

  return (
    <div className="space-y-2.5 border bg-[#FFFFFF] p-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold capitalize text-[#1F1A17]">
          {monthTitle}
        </span>
        <div className="flex items-center gap-1">
          {selectedYmd ? (
            <button
              type="button"
              onClick={() => onSelectYmd("")}
              className="mr-1 px-2 py-1 text-[11px] text-[#6B625B] underline hover:text-[#1F1A17]"
            >
              {copy.clearDate}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="flex h-7 w-7 items-center justify-center border border-[#E6E0D9] hover:bg-[#F3EDE6]"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="flex h-7 w-7 items-center justify-center border border-[#E6E0D9] hover:bg-[#F3EDE6]"
            aria-label="Next month"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-[#6B625B]">
        {WEEKDAYS_BY_LANG[lang].map((wd) => (
          <div key={wd} className="py-1">
            {wd}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const ymd = toYmd(d);
          const inMonth = d.getMonth() === cursor.month;
          const isPast = ymd < todayYmd;
          const isBusy = !isPast && busySet.has(ymd);
          const isSelected = ymd === selectedYmd;
          const disabled = isPast || isBusy;

          return (
            <button
              key={ymd}
              type="button"
              disabled={disabled}
              onClick={() => onSelectYmd(ymd)}
              className={cn(
                "flex h-9 items-center justify-center rounded-[4px] border text-xs transition-colors",
                !inMonth && "opacity-35",
                isSelected
                  ? "border-[#1F1A17] border-b-2 bg-[#1F1A17] font-semibold text-[#FAF8F5]"
                  : isPast
                    ? "cursor-not-allowed border-transparent bg-[#FAF8F5] text-[#6B625B]/40"
                    : isBusy
                      ? "cursor-not-allowed border-[#E6E0D9] bg-[#F3EDE6] text-[#6B625B]/65 line-through"
                      : "border-[#E6E0D9] bg-[#FFFFFF] text-[#1F1A17] hover:border-[#A84300] hover:bg-[#FAF8F5]"
              )}
              style={
                isSelected ? { borderBottomColor: brandColor } : undefined
              }
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#6B625B]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 border border-[#E6E0D9] bg-[#FFFFFF]" />
            {copy.legendFree}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 border border-[#E6E0D9] bg-[#F3EDE6]" />
            <span className="line-through">{copy.legendBusy}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              className="inline-block h-2.5 w-2.5"
              style={{ backgroundColor: brandColor }}
            />
            {copy.legendSelected}
          </span>
        </div>
      </div>

      {selectedYmd ? (
        <PublicGoldenHourHint
          lang={lang}
          ymd={selectedYmd}
          locationText={locationText}
          studioAddress={studioAddress}
          timeZone={timeZone}
        />
      ) : null}

      <p className="text-[11px] leading-relaxed text-[#6B625B]">
        {copy.disclaimer}
      </p>
    </div>
  );
}

const LEGAL_COPY: Record<
  BriefLang,
  {
    impressumBtn: string;
    privacyBtn: string;
    impressumTitle: string;
    privacyTitle: string;
    close: string;
    privacyBody: (studioName: string, email?: string | null) => string;
  }
> = {
  uk: {
    impressumBtn: "Impressum / Реквізити",
    privacyBtn: "Конфіденційність (DSGVO)",
    impressumTitle: "Impressum / Інформація про студію",
    privacyTitle: "Захист персональних даних (DSGVO / GDPR)",
    close: "Закрити",
    privacyBody: (studioName, email) =>
      `Відповідальна особа: ${studioName}${email ? ` (${email})` : ""}. Дані, які ви вказуєте у формі запиту (ім’я, контакти, бажана дата та побажання щодо зйомки), обробляються виключно з метою підготовки пропозиції, узгодження дати та комунікації з вами (ст. 6 абз. 1 п. b DSGVO / GDPR). Дані не передаються третім особам у рекламних цілях. Ви маєте право на доступ, виправлення або видалення ваших даних за запитом.`,
  },
  de: {
    impressumBtn: "Impressum",
    privacyBtn: "Datenschutz (DSGVO)",
    impressumTitle: "Impressum (Angaben gemäß § 5 DDG)",
    privacyTitle: "Datenschutzhinweise gemäß Art. 13 DSGVO",
    close: "Schließen",
    privacyBody: (studioName, email) =>
      `Verantwortlich: ${studioName}${email ? ` (${email})` : ""}. Die von Ihnen im Anfrageformular eingegebenen personenbezogenen Daten (Name, Kontaktdaten, Wunschtermin und Projektdetails) werden ausschließlich zur Bearbeitung Ihrer Anfrage, zur Angebotserstellung und zur Terminabstimmung verarbeitet (Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO). Eine Weitergabe zu Werbezwecken erfolgt nicht. Sie haben jederzeit das Recht auf Auskunft, Berichtigung und Löschung Ihrer Daten.`,
  },
  en: {
    impressumBtn: "Imprint (Impressum)",
    privacyBtn: "Privacy Policy (GDPR)",
    impressumTitle: "Legal Notice / Impressum (§ 5 DDG)",
    privacyTitle: "Privacy Notice (Art. 13 GDPR / DSGVO)",
    close: "Close",
    privacyBody: (studioName, email) =>
      `Controller: ${studioName}${email ? ` (${email})` : ""}. Personal data submitted via this booking inquiry form (name, contact details, preferred date, and shoot notes) is processed solely to review your inquiry, prepare a quote, and coordinate your photoshoot (Art. 6(1)(b) GDPR). Your data is never sold or shared for advertising purposes. You may request access, correction, or deletion of your data at any time.`,
  },
};

export function PublicLegalFooter({
  lang,
  legal,
}: {
  lang: BriefLang;
  legal: PublicLegalInfo;
}) {
  const [modal, setModal] = useState<"impressum" | "privacy" | null>(null);
  const copy = LEGAL_COPY[lang];

  const autoImpressumLines = [
    legal.businessName,
    legal.ownerName ? `Inhaber / Owner: ${legal.ownerName}` : null,
    legal.address || null,
    legal.email ? `E-Mail: ${legal.email}` : null,
    legal.phone ? `Tel.: ${legal.phone}` : null,
    legal.taxId ? `Steuernummer / Tax ID: ${legal.taxId}` : null,
  ].filter(Boolean);

  return (
    <>
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E0D9] pt-4 text-xs text-[#6B625B]">
        <span>© {new Date().getFullYear()} {legal.businessName}</span>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setModal("impressum")}
            className="underline-offset-4 hover:text-[#1F1A17] hover:underline"
          >
            {copy.impressumBtn}
          </button>
          {legal.privacyPolicyUrl ? (
            <a
              href={legal.privacyPolicyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline-offset-4 hover:text-[#1F1A17] hover:underline"
            >
              {copy.privacyBtn}
            </a>
          ) : (
            <button
              type="button"
              onClick={() => setModal("privacy")}
              className="underline-offset-4 hover:text-[#1F1A17] hover:underline"
            >
              {copy.privacyBtn}
            </button>
          )}
        </div>
      </footer>

      {modal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setModal(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-[6px] border border-[#E6E0D9] bg-[#FFFFFF] p-5 text-[#1F1A17]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E6E0D9] pb-2.5">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                <ShieldCheck className="h-4 w-4 text-[#A84300]" />
                <span>
                  {modal === "impressum"
                    ? copy.impressumTitle
                    : copy.privacyTitle}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="p-1 text-[#6B625B] hover:text-[#1F1A17]"
                aria-label={copy.close}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modal === "impressum" ? (
              <div className="whitespace-pre-wrap text-xs leading-relaxed text-[#1F1A17]">
                {legal.impressumText?.trim()
                  ? legal.impressumText
                  : autoImpressumLines.join("\n")}
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-[#1F1A17]">
                {copy.privacyBody(legal.businessName, legal.email)}
              </p>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
