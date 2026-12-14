import { db } from "@/lib/db";
import { addDaysToYmd, getZonedYmd } from "@/lib/timezone";

export interface PublicCustomLink {
  labelUk: string;
  labelDe: string;
  labelEn: string;
  url: string;
}

export function parsePublicLinks(json?: string | null): PublicCustomLink[] {
  if (!json?.trim()) return [];
  try {
    const raw = JSON.parse(json);
    if (!Array.isArray(raw)) return [];
    const out: PublicCustomLink[] = [];
    for (const item of raw.slice(0, 6)) {
      if (!item || typeof item !== "object") continue;
      const url = typeof item.url === "string" ? item.url.trim() : "";
      if (!/^https?:\/\//i.test(url)) continue;
      const fallback =
        (typeof item.labelUk === "string" && item.labelUk.trim()) ||
        (typeof item.labelDe === "string" && item.labelDe.trim()) ||
        (typeof item.labelEn === "string" && item.labelEn.trim()) ||
        url;
      out.push({
        labelUk:
          (typeof item.labelUk === "string" && item.labelUk.trim()) || fallback,
        labelDe:
          (typeof item.labelDe === "string" && item.labelDe.trim()) || fallback,
        labelEn:
          (typeof item.labelEn === "string" && item.labelEn.trim()) || fallback,
        url,
      });
    }
    return out;
  } catch {
    return [];
  }
}

function formatYmdObj(ymd: { year: number; month: number; day: number }): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${ymd.year}-${pad(ymd.month)}-${pad(ymd.day)}`;
}

/**
 * Computes privacy-safe list of unavailable YYYY-MM-DD dates for a studio by combining:
 * 1) Non-cancelled scheduled shoots
 * 2) Explicit StudioBlockedDate placeholders ("заглушки / вихідні")
 * 3) Lead-time buffer days from today (e.g. today + next 2 days)
 */
export async function getPublicUnavailableDates(params: {
  studioId: string;
  timeZone: string;
  leadDaysBuffer: number;
}): Promise<{ todayYmd: string; busyDates: string[] }> {
  const now = new Date();
  const todayObj = getZonedYmd(now, params.timeZone);
  const todayYmd = formatYmdObj(todayObj);
  const busy = new Set<string>();

  const buffer = Math.max(0, Math.min(60, params.leadDaysBuffer || 0));
  for (let i = 0; i <= buffer; i++) {
    if (i === 0 && buffer === 0) break;
    // When buffer > 0, block today (i = 0) through today + buffer - 1 or buffer:
    // e.g. buffer = 2 blocks today and tomorrow (2 nearest days)
    if (i < buffer) {
      busy.add(formatYmdObj(addDaysToYmd(todayObj, i)));
    }
  }

  const cutoff = new Date(now.getTime() - 36 * 3_600_000);
  const [shoots, blocked] = await Promise.all([
    db.shoot.findMany({
      where: {
        studioId: params.studioId,
        status: { not: "CANCELLED" },
        startTime: { gte: cutoff },
      },
      select: { startTime: true, endTime: true },
    }),
    db.studioBlockedDate.findMany({
      where: {
        studioId: params.studioId,
        ymd: { gte: todayYmd },
      },
      select: { ymd: true },
    }),
  ]);

  for (const b of blocked) {
    busy.add(b.ymd);
  }

  for (const s of shoots) {
    const startObj = getZonedYmd(s.startTime, params.timeZone);
    const startStr = formatYmdObj(startObj);
    busy.add(startStr);

    if (s.endTime && s.endTime.getTime() > s.startTime.getTime()) {
      const endObj = getZonedYmd(s.endTime, params.timeZone);
      const endStr = formatYmdObj(endObj);
      let cursor: { year: number; month: number; day: number } = startObj;
      let safety = 0;
      while (formatYmdObj(cursor) < endStr && safety < 14) {
        cursor = addDaysToYmd(cursor, 1);
        busy.add(formatYmdObj(cursor));
        safety++;
      }
    }
  }

  return {
    todayYmd,
    busyDates: Array.from(busy).sort(),
  };
}
