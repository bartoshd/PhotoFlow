import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { getRuntimeStudioTimezone, getZonedClock } from "@/lib/timezone";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMoney(
  amount: number | string,
  currency: "EUR" | "UAH" | "USD" = "EUR"
): string {
  const numeric = typeof amount === "string" ? Number(amount) : amount;
  const safe = Number.isFinite(numeric) ? numeric : 0;
  const symbols: Record<"EUR" | "UAH" | "USD", string> = {
    EUR: "€",
    UAH: "₴",
    USD: "$",
  };
  const formatted = new Intl.NumberFormat("uk-UA", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(safe);
  return `${formatted} ${symbols[currency]}`;
}

export function formatDateUk(
  date: Date | string | null | undefined,
  timeZone?: string
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  const tz = timeZone || getRuntimeStudioTimezone();
  return new Intl.DateTimeFormat("uk-UA", {
    timeZone: tz,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatDateTimeUk(
  date: Date | string | null | undefined,
  timeZone?: string
): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  const tz = timeZone || getRuntimeStudioTimezone();
  return new Intl.DateTimeFormat("uk-UA", {
    timeZone: tz,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function toDateInputValue(
  date: Date | string | null | undefined,
  timeZone?: string
): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  const tz = timeZone || getRuntimeStudioTimezone();
  return getZonedClock(d, tz).ymdString;
}

export function toDateTimeLocalValue(
  date: Date | string | null | undefined,
  timeZone?: string
): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  const tz = timeZone || getRuntimeStudioTimezone();
  const { ymdString, hhmm } = getZonedClock(d, tz);
  return `${ymdString}T${hhmm}`;
}

/**
 * Adds `hours` to a `YYYY-MM-DDTHH:mm` local input string while clamping
 * to 23:59 of the same day so the shoot end stays on the start date by default.
 */
export function addHoursToDateTimeLocal(
  startVal: string,
  hours = 2
): string {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/.exec(startVal.trim());
  if (!match) return "";
  const [, ymd, hhStr, mmStr] = match;
  const totalMinutes = Number(hhStr) * 60 + Number(mmStr) + hours * 60;
  const clamped = Math.min(23 * 60 + 59, Math.max(0, totalMinutes));
  const outH = String(Math.floor(clamped / 60)).padStart(2, "0");
  const outM = String(clamped % 60).padStart(2, "0");
  return `${ymd}T${outH}:${outM}`;
}

/**
 * Keeps the end-time date synchronized with the start-time date whenever
 * `endVal` is blank or still sits on the previous start date.
 */
export function syncEndDateWithStartDate(
  prevStartVal: string,
  nextStartVal: string,
  currentEndVal: string
): string {
  const nextDate = nextStartVal.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) return currentEndVal;
  if (!currentEndVal) {
    return addHoursToDateTimeLocal(nextStartVal, 2);
  }
  const endMatch = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(
    currentEndVal.trim()
  );
  if (!endMatch) {
    return addHoursToDateTimeLocal(nextStartVal, 2);
  }
  const [, endDate, endTimePart] = endMatch;
  const prevDate = prevStartVal.slice(0, 10);
  if (!prevDate || endDate === prevDate) {
    return `${nextDate}T${endTimePart}`;
  }
  return currentEndVal;
}

/**
 * Adds exact calendar months to a `YYYY-MM-DD` string, clamping day-of-month
 * (e.g. Aug 31 + 6 months -> Feb 28/29).
 */
export function addCalendarMonthsYmd(ymd: string, months = 6): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!match) return "";
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const targetFirst = new Date(Date.UTC(year, monthIdx + months, 1));
  const lastDay = new Date(
    Date.UTC(targetFirst.getUTCFullYear(), targetFirst.getUTCMonth() + 1, 0)
  ).getUTCDate();
  const clampedDay = Math.min(day, lastDay);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${targetFirst.getUTCFullYear()}-${pad(targetFirst.getUTCMonth() + 1)}-${pad(clampedDay)}`;
}

export function addCalendarMonthsDate(date: Date, months = 6): Date {
  const year = date.getUTCFullYear();
  const monthIdx = date.getUTCMonth();
  const day = date.getUTCDate();
  const targetFirst = new Date(Date.UTC(year, monthIdx + months, 1));
  const lastDay = new Date(
    Date.UTC(targetFirst.getUTCFullYear(), targetFirst.getUTCMonth() + 1, 0)
  ).getUTCDate();
  const clampedDay = Math.min(day, lastDay);
  return new Date(
    Date.UTC(
      targetFirst.getUTCFullYear(),
      targetFirst.getUTCMonth(),
      clampedDay,
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds()
    )
  );
}

const NATURAL_FILENAME_COLLATOR = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

export function compareFilenamesNatural(a: string, b: string): number {
  return NATURAL_FILENAME_COLLATOR.compare(a, b);
}

export function resolveShootLocationDisplay(params: {
  locationName?: string | null;
  locationAddress?: string | null;
  locationMapsUrl?: string | null;
  emptyLabel?: string;
}): { heading: string; subline: string | null; hasAny: boolean } {
  const name = params.locationName?.trim() || null;
  const addr = params.locationAddress?.trim() || null;
  const url = params.locationMapsUrl?.trim() || null;
  if (name) {
    return { heading: name, subline: addr, hasAny: true };
  }
  if (addr) {
    return { heading: addr, subline: null, hasAny: true };
  }
  if (url) {
    return {
      heading: "Локація за посиланням Google Maps",
      subline: null,
      hasAny: true,
    };
  }
  return {
    heading: params.emptyLabel ?? "Локація не вказана",
    subline: null,
    hasAny: false,
  };
}
