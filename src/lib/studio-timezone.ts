import { db } from "@/lib/db";
import { getAdminSession } from "@/lib/server-auth";
import {
  STUDIO_TIMEZONE,
  addDaysToYmd,
  getZonedYmd,
  isValidIanaTimeZone,
  makeZonedDate,
  parseStudioDateInput,
  setRuntimeStudioTimezone,
} from "@/lib/timezone";

export async function getOrCreateStudioSettings(studioId = "default") {
  const existing = await db.studioSettings.findUnique({
    where: { studioId },
  });
  if (existing) return existing;

  const studio = await db.studio.findUnique({
    where: { id: studioId },
    select: { name: true, ownerName: true, ownerEmail: true, ownerPhone: true },
  });

  return db.studioSettings.upsert({
    where: { studioId },
    create: {
      studioId,
      businessName: studio?.name || (studioId === "default" ? "BARTOSH photography" : "Фотостудія"),
      ownerName: studio?.ownerName ?? null,
      email: studio?.ownerEmail ?? null,
      phone: studio?.ownerPhone ?? null,
    },
    update: {},
  });
}

export async function getStudioTimezone(explicitStudioId?: string): Promise<string> {
  try {
    let targetStudioId = explicitStudioId;
    if (!targetStudioId) {
      const session = await getAdminSession().catch(() => null);
      targetStudioId = session?.studioId ?? "default";
    }
    const settings = await db.studioSettings.findUnique({
      where: { studioId: targetStudioId },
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

export function resolveDefaultInvoiceLocale(timeZone: string): "uk" | "de" {
  return [
    "Europe/Kyiv",
    "Europe/Kiev",
    "Europe/Uzhgorod",
    "Europe/Zaporozhye",
    "Europe/Simferopol",
  ].includes(timeZone.trim())
    ? "uk"
    : "de";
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
