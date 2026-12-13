export const STUDIO_TIMEZONE = "Europe/Berlin";

export const POPULAR_STUDIO_TIMEZONES: Array<{ value: string; label: string }> = [
  { value: "Europe/Berlin", label: "UTC+01:00 / CET · Берлін, Прага, Варшава, Відень, Париж" },
  { value: "Europe/Kyiv", label: "UTC+02:00 / EET · Київ, Вільнюс, Бухарест, Афіни" },
  { value: "Europe/London", label: "UTC+00:00 / GMT · Лондон, Дублін, Лісабон" },
  { value: "Asia/Dubai", label: "UTC+04:00 / GST · Дубай, Баку, Тбілісі" },
  { value: "Asia/Tokyo", label: "UTC+09:00 / JST · Токіо, Сеул" },
  { value: "Australia/Sydney", label: "UTC+10:00 / AEST · Сідней, Мельбурн" },
  { value: "America/New_York", label: "UTC-05:00 / EST · Нью-Йорк, Торонто, Маямі" },
  { value: "America/Chicago", label: "UTC-06:00 / CST · Чикаго, Даллас, Мехіко" },
  { value: "America/Los_Angeles", label: "UTC-08:00 / PST · Лос-Анджелес, Ванкувер" },
  { value: "UTC", label: "UTC+00:00 · Всесвітній координований час (UTC)" },
];

export interface TimeZoneOption {
  value: string;
  label: string;
  offsetMinutes: number;
}

export interface TimeZoneRegionGroup {
  region: string;
  zones: TimeZoneOption[];
}

const REGION_LABELS: Record<string, string> = {
  Europe: "Європа",
  America: "Америка (Північна та Південна)",
  Asia: "Азія",
  Pacific: "Тихий океан",
  Australia: "Австралія",
  Africa: "Африка",
  Atlantic: "Атлантика",
  Indian: "Індійський океан",
  Arctic: "Арктика",
  Antarctica: "Антарктида",
  Other: "UTC та інші",
};

const REGION_ORDER = [
  "Europe",
  "America",
  "Asia",
  "Australia",
  "Pacific",
  "Africa",
  "Atlantic",
  "Indian",
  "Arctic",
  "Antarctica",
  "Other",
];

const FALLBACK_IANA_TIMEZONES = [
  "UTC",
  "Europe/London",
  "Europe/Dublin",
  "Europe/Lisbon",
  "Europe/Madrid",
  "Europe/Paris",
  "Europe/Brussels",
  "Europe/Amsterdam",
  "Europe/Berlin",
  "Europe/Zurich",
  "Europe/Rome",
  "Europe/Vienna",
  "Europe/Prague",
  "Europe/Warsaw",
  "Europe/Budapest",
  "Europe/Stockholm",
  "Europe/Oslo",
  "Europe/Copenhagen",
  "Europe/Kyiv",
  "Europe/Bucharest",
  "Europe/Sofia",
  "Europe/Athens",
  "Europe/Helsinki",
  "Europe/Riga",
  "Europe/Tallinn",
  "Europe/Vilnius",
  "Europe/Chisinau",
  "Europe/Istanbul",
  "Asia/Tbilisi",
  "Asia/Yerevan",
  "Asia/Baku",
  "Asia/Dubai",
  "Asia/Jerusalem",
  "Asia/Almaty",
  "Asia/Bangkok",
  "Asia/Singapore",
  "Asia/Hong_Kong",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Australia/Perth",
  "Australia/Adelaide",
  "Australia/Sydney",
  "Pacific/Auckland",
  "America/St_Johns",
  "America/Halifax",
  "America/New_York",
  "America/Toronto",
  "America/Chicago",
  "America/Mexico_City",
  "America/Denver",
  "America/Phoenix",
  "America/Los_Angeles",
  "America/Vancouver",
  "America/Anchorage",
  "Pacific/Honolulu",
  "America/Sao_Paulo",
  "America/Argentina/Buenos_Aires",
  "Africa/Cairo",
  "Africa/Johannesburg",
  "Africa/Casablanca",
];

function formatUtcOffsetLabel(offsetMinutes: number): string {
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMinutes);
  const hh = String(Math.floor(abs / 60)).padStart(2, "0");
  const mm = String(abs % 60).padStart(2, "0");
  return `UTC${sign}${hh}:${mm}`;
}

export function getAllTimeZoneGroups(referenceDate = new Date()): TimeZoneRegionGroup[] {
  let supported: string[] = [];
  try {
    if (typeof Intl.supportedValuesOf === "function") {
      supported = Intl.supportedValuesOf("timeZone");
    }
  } catch {
    supported = [];
  }

  const uniqueSet = new Set<string>(
    supported.length > 0 ? [...supported, "UTC"] : FALLBACK_IANA_TIMEZONES
  );

  const buckets = new Map<string, TimeZoneOption[]>();
  for (const zone of uniqueSet) {
    let offsetMinutes = 0;
    try {
      offsetMinutes = getTimeZoneOffsetMinutes(referenceDate, zone);
    } catch {
      continue;
    }

    const prefix = zone.includes("/") ? zone.split("/")[0] : "Other";
    const regionKey = prefix in REGION_LABELS ? prefix : "Other";
    const prettyZone = zone.replace(/_/g, " ");
    const label = `(${formatUtcOffsetLabel(offsetMinutes)}) ${prettyZone}`;

    const list = buckets.get(regionKey) ?? [];
    list.push({ value: zone, label, offsetMinutes });
    buckets.set(regionKey, list);
  }

  return REGION_ORDER.filter((key) => (buckets.get(key)?.length ?? 0) > 0).map(
    (key) => {
      const zones = (buckets.get(key) ?? []).sort((a, b) => {
        if (a.offsetMinutes !== b.offsetMinutes) {
          return a.offsetMinutes - b.offsetMinutes;
        }
        return a.value.localeCompare(b.value);
      });
      return {
        region: REGION_LABELS[key] ?? key,
        zones,
      };
    }
  );
}

export function isValidIanaTimeZone(timeZone: string): boolean {
  const trimmed = timeZone.trim();
  if (!trimmed) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: trimmed }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

let runtimeStudioTimezone = STUDIO_TIMEZONE;

export function setRuntimeStudioTimezone(timeZone: string | null | undefined): void {
  if (timeZone && isValidIanaTimeZone(timeZone)) {
    runtimeStudioTimezone = timeZone.trim();
  }
}

export function getRuntimeStudioTimezone(): string {
  return runtimeStudioTimezone;
}

export interface ZonedYmd {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  weekday: number; // 0 = Sun .. 6 = Sat
}

export function getTimeZoneOffsetMinutes(
  date: Date,
  timeZone = getRuntimeStudioTimezone()
): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const values: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type] = Number.parseInt(part.value, 10);
    }
  }

  const asUtc = Date.UTC(
    values.year,
    values.month - 1,
    values.day,
    values.hour === 24 ? 0 : values.hour,
    values.minute,
    values.second
  );
  return Math.round((asUtc - date.getTime()) / 60000);
}

export function makeZonedDate(
  year: number,
  month1Based: number,
  day: number,
  hour: number,
  minute: number,
  timeZone = getRuntimeStudioTimezone()
): Date {
  const approxUtc = new Date(
    Date.UTC(year, month1Based - 1, day, hour, minute, 0)
  );
  const firstOffset = getTimeZoneOffsetMinutes(approxUtc, timeZone);
  const candidate = new Date(approxUtc.getTime() - firstOffset * 60000);
  const secondOffset = getTimeZoneOffsetMinutes(candidate, timeZone);
  if (secondOffset !== firstOffset) {
    return new Date(approxUtc.getTime() - secondOffset * 60000);
  }
  return candidate;
}

export function getZonedYmd(
  date: Date,
  timeZone = getRuntimeStudioTimezone()
): ZonedYmd {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = p.value;
  }

  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  return {
    year: Number.parseInt(map.year, 10),
    month: Number.parseInt(map.month, 10),
    day: Number.parseInt(map.day, 10),
    weekday: weekdayMap[map.weekday] ?? date.getDay(),
  };
}

export function addDaysToYmd(
  ymd: { year: number; month: number; day: number },
  deltaDays: number
): { year: number; month: number; day: number } {
  const d = new Date(Date.UTC(ymd.year, ymd.month - 1, ymd.day + deltaDays, 12, 0, 0));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}

export function getZonedClock(
  date = new Date(),
  timeZone = getRuntimeStudioTimezone()
): { ymdString: string; hhmm: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = part.value;
  }
  const hour = map.hour === "24" ? "00" : map.hour || "00";
  const minute = map.minute || "00";
  return {
    ymdString: `${map.year}-${map.month}-${map.day}`,
    hhmm: `${hour}:${minute}`,
  };
}

export function parseStudioDateInput(
  raw: string | null | undefined,
  timeZone = getRuntimeStudioTimezone()
): Date | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;

  if (/(Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) {
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const dtMatch = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?$/
  );
  if (dtMatch) {
    const year = Number.parseInt(dtMatch[1], 10);
    const month = Number.parseInt(dtMatch[2], 10);
    const day = Number.parseInt(dtMatch[3], 10);
    const hour = Number.parseInt(dtMatch[4], 10);
    const minute = Number.parseInt(dtMatch[5], 10);
    const second = dtMatch[6] ? Number.parseInt(dtMatch[6], 10) : 0;
    const base = makeZonedDate(year, month, day, hour, minute, timeZone);
    return second > 0 ? new Date(base.getTime() + second * 1000) : base;
  }

  const dateOnlyMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    const year = Number.parseInt(dateOnlyMatch[1], 10);
    const month = Number.parseInt(dateOnlyMatch[2], 10);
    const day = Number.parseInt(dateOnlyMatch[3], 10);
    return makeZonedDate(year, month, day, 12, 0, timeZone);
  }

  const fallback = new Date(trimmed);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}
