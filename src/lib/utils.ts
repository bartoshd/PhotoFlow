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
