import { db } from "@/lib/db";
import {
  STUDIO_TIMEZONE,
  addDaysToYmd,
  getZonedYmd,
  isValidIanaTimeZone,
  makeZonedDate,
  parseStudioDateInput,
  setRuntimeStudioTimezone,
} from "@/lib/timezone";

export async function getStudioTimezone(): Promise<string> {
  try {
    const settings = await db.studioSettings.findUnique({
      where: { id: "default" },
      select: { digestTimezone: true },
    });
    const tz = settings?.digestTimezone?.trim();
    if (tz && isValidIanaTimeZone(tz)) {
      setRuntimeStudioTimezone(tz);
      return tz;
    }
  } catch {
    // fallback safely during build or transient DB error
  }
  return STUDIO_TIMEZONE;
}

export function reparseFormDate(
  raw: FormDataEntryValue | string | null | undefined,
  timeZone: string
): string | undefined {
  const str = typeof raw === "string" ? raw : raw?.toString();
  if (!str?.trim()) return str?.trim();
  const parsed = parseStudioDateInput(str, timeZone);
  return parsed ? parsed.toISOString() : str.trim();
}

export function getStudioDayBounds(
  timeZone: string,
  now = new Date()
): { start: Date; end: Date } {
  const today = getZonedYmd(now, timeZone);
  const tomorrow = addDaysToYmd(today, 1);
  return {
    start: makeZonedDate(today.year, today.month, today.day, 0, 0, timeZone),
    end: makeZonedDate(tomorrow.year, tomorrow.month, tomorrow.day, 0, 0, timeZone),
  };
}
