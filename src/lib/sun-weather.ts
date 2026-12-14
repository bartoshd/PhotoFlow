export interface GeoPoint {
  lat: number;
  lon: number;
  label: string;
  fromMapsUrl?: boolean;
}

export interface SunEphemeris {
  sunrise: string | null;
  sunset: string | null;
  morningGoldenStart: string | null;
  morningGoldenEnd: string | null;
  eveningGoldenStart: string | null;
  eveningGoldenEnd: string | null;
  morningBlueStart: string | null;
  eveningBlueEnd: string | null;
  eveningGoldenStartMs: number | null;
  eveningGoldenEndMs: number | null;
  morningGoldenStartMs: number | null;
  morningGoldenEndMs: number | null;
  locationLabel: string;
}

const KNOWN_CITIES: Array<{
  patterns: string[];
  lat: number;
  lon: number;
  label: string;
}> = [
  { patterns: ["bonn", "бонн"], lat: 50.7374, lon: 7.0982, label: "Bonn" },
  { patterns: ["köln", "koeln", "cologne", "кельн"], lat: 50.9375, lon: 6.9603, label: "Köln" },
  { patterns: ["düsseldorf", "duesseldorf", "дюссельдорф"], lat: 51.2277, lon: 6.7735, label: "Düsseldorf" },
  { patterns: ["dortmund", "дортмунд"], lat: 51.5136, lon: 7.4653, label: "Dortmund" },
  { patterns: ["essen", "ессен"], lat: 51.4556, lon: 7.0116, label: "Essen" },
  { patterns: ["aachen", "аахен"], lat: 50.7753, lon: 6.0839, label: "Aachen" },
  { patterns: ["koblenz", "кобленц"], lat: 50.3569, lon: 7.589, label: "Koblenz" },
  { patterns: ["frankfurt", "франкфурт"], lat: 50.1109, lon: 8.6821, label: "Frankfurt" },
  { patterns: ["berlin", "берлін"], lat: 52.52, lon: 13.405, label: "Berlin" },
  { patterns: ["münchen", "muenchen", "munich", "мюнхен"], lat: 48.1351, lon: 11.582, label: "München" },
  { patterns: ["hamburg", "гамбург"], lat: 53.5511, lon: 9.9937, label: "Hamburg" },
  { patterns: ["stuttgart", "штутгарт"], lat: 48.7758, lon: 9.1829, label: "Stuttgart" },
  { patterns: ["leipzig", "лейпциг"], lat: 51.3397, lon: 12.3731, label: "Leipzig" },
  { patterns: ["dresden", "дрезден"], lat: 51.0504, lon: 13.7373, label: "Dresden" },
  { patterns: ["київ", "kyiv", "kiev"], lat: 50.4501, lon: 30.5234, label: "Київ" },
  { patterns: ["львів", "lviv"], lat: 49.8397, lon: 24.0297, label: "Львів" },
  { patterns: ["одес", "odesa", "odessa"], lat: 46.4825, lon: 30.7233, label: "Одеса" },
  { patterns: ["дніпр", "dnipro"], lat: 48.4647, lon: 35.0462, label: "Дніпро" },
  { patterns: ["харків", "kharkiv"], lat: 49.9935, lon: 36.2304, label: "Харків" },
  { patterns: ["ужгород", "uzhhorod", "uzhgorod"], lat: 48.6208, lon: 22.2879, label: "Ужгород" },
  { patterns: ["івано-франківськ", "ivano-frankivsk", "франківськ"], lat: 48.9226, lon: 24.7111, label: "Івано-Франківськ" },
  { patterns: ["тернопіль", "ternopil"], lat: 49.5535, lon: 25.5948, label: "Тернопіль" },
  { patterns: ["чернівці", "chernivtsi"], lat: 48.2921, lon: 25.9358, label: "Чернівці" },
  { patterns: ["вінниц", "vinnytsia"], lat: 49.2331, lon: 28.4682, label: "Вінниця" },
  { patterns: ["луцьк", "lutsk"], lat: 50.7472, lon: 25.3254, label: "Луцьк" },
  { patterns: ["рівне", "rivne"], lat: 50.6199, lon: 26.2516, label: "Рівне" },
  { patterns: ["полтав", "poltava"], lat: 49.5883, lon: 34.5514, label: "Полтава" },
  { patterns: ["житомир", "zhytomyr"], lat: 50.2547, lon: 28.6587, label: "Житомир" },
  { patterns: ["запоріж", "zaporizh"], lat: 47.8388, lon: 35.1396, label: "Запоріжжя" },
  { patterns: ["варшав", "warsaw", "warszawa"], lat: 52.2297, lon: 21.0122, label: "Warszawa" },
  { patterns: ["краків", "kraków", "krakow"], lat: 50.0647, lon: 19.945, label: "Kraków" },
  { patterns: ["праг", "prague", "praha"], lat: 50.0755, lon: 14.4378, label: "Praha" },
  { patterns: ["віден", "vienna", "wien"], lat: 48.2082, lon: 16.3738, label: "Wien" },
  { patterns: ["цюрих", "zurich", "zürich"], lat: 47.3769, lon: 8.5417, label: "Zürich" },
  { patterns: ["амстердам", "amsterdam"], lat: 52.3676, lon: 4.9041, label: "Amsterdam" },
];

export function extractCoordsFromMapsUrl(url?: string | null): { lat: number; lon: number } | null {
  if (!url) return null;
  const atMatch = url.match(/@(-?\d{1,2}\.\d{3,}),(-?\d{1,3}\.\d{3,})/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lon = Number(atMatch[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) return { lat, lon };
  }
  const qMatch = url.match(/[?&](?:q|ll|query)=(-?\d{1,2}\.\d{3,})[,%2C]+(-?\d{1,3}\.\d{3,})/i);
  if (qMatch) {
    const lat = Number(qMatch[1]);
    const lon = Number(qMatch[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) return { lat, lon };
  }
  return null;
}

export function resolveLocationCoords(params: {
  mapsUrl?: string | null;
  locationAddress?: string | null;
  locationName?: string | null;
  studioAddress?: string | null;
  timeZone?: string;
}): GeoPoint {
  const urlCoords = extractCoordsFromMapsUrl(params.mapsUrl);
  if (urlCoords) {
    return {
      ...urlCoords,
      label: params.locationName?.trim() || "Координати мапи",
      fromMapsUrl: true,
    };
  }

  const candidates = [
    params.locationAddress,
    params.locationName,
    params.studioAddress,
  ]
    .filter(Boolean)
    .map((s) => s!.toLowerCase());

  for (const text of candidates) {
    for (const city of KNOWN_CITIES) {
      if (city.patterns.some((p) => text.includes(p))) {
        return { lat: city.lat, lon: city.lon, label: city.label };
      }
    }
  }

  const tz = params.timeZone || "Europe/Berlin";
  if (
    tz.includes("Kyiv") ||
    tz.includes("Kiev") ||
    tz.includes("Zaporozhye") ||
    tz.includes("Uzhgorod")
  ) {
    return { lat: 50.4501, lon: 30.5234, label: "Київ" };
  }
  if (tz.includes("Warsaw")) {
    return { lat: 52.2297, lon: 21.0122, label: "Warszawa" };
  }
  if (tz.includes("Vienna")) {
    return { lat: 48.2082, lon: 16.3738, label: "Wien" };
  }
  if (tz.includes("Prague")) {
    return { lat: 50.0755, lon: 14.4378, label: "Praha" };
  }
  // Default NRW (Bonn / Köln) for Europe/Berlin
  return { lat: 50.83, lon: 7.02, label: "NRW (Bonn/Köln)" };
}

function dayOfYear(year: number, month: number, day: number): number {
  const start = Date.UTC(year, 0, 1);
  const current = Date.UTC(year, month - 1, day);
  return Math.floor((current - start) / 86_400_000) + 1;
}

function formatTimeInTz(ms: number | null, timeZone: string): string | null {
  if (ms === null || !Number.isFinite(ms)) return null;
  try {
    return new Intl.DateTimeFormat("uk-UA", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(ms));
  } catch {
    return new Intl.DateTimeFormat("uk-UA", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(ms));
  }
}

/**
 * Computes Sunrise, Sunset, Golden Hour (-4°..+6° solar altitude), and Blue Hour (-6°..-4°)
 * using NOAA solar equations. Zero external API calls required.
 */
export function computeSunEphemeris(
  ymdOrIso: string | Date,
  point: GeoPoint,
  timeZone = "Europe/Berlin"
): SunEphemeris | null {
  let year: number;
  let month: number;
  let day: number;

  if (typeof ymdOrIso === "string") {
    const m = ymdOrIso.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) {
      year = Number(m[1]);
      month = Number(m[2]);
      day = Number(m[3]);
    } else {
      const d = new Date(ymdOrIso);
      if (Number.isNaN(d.getTime())) return null;
      year = d.getUTCFullYear();
      month = d.getUTCMonth() + 1;
      day = d.getUTCDate();
    }
  } else {
    if (Number.isNaN(ymdOrIso.getTime())) return null;
    year = ymdOrIso.getUTCFullYear();
    month = ymdOrIso.getUTCMonth() + 1;
    day = ymdOrIso.getUTCDate();
  }

  const n = dayOfYear(year, month, day);
  const gamma = ((2 * Math.PI) / 365) * (n - 1);

  const eqtime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const latRad = (point.lat * Math.PI) / 180;
  const solarNoonMin = 720 - 4 * point.lon - eqtime;
  const dayStartUtcMs = Date.UTC(year, month - 1, day, 0, 0, 0);

  function eventMs(altDeg: number, isEvening: boolean): number | null {
    const altRad = (altDeg * Math.PI) / 180;
    const denom = Math.cos(latRad) * Math.cos(decl);
    if (Math.abs(denom) < 1e-8) return null;
    const cosHa =
      (Math.sin(altRad) - Math.sin(latRad) * Math.sin(decl)) / denom;
    if (cosHa < -1 || cosHa > 1) return null;
    const haDeg = (Math.acos(cosHa) * 180) / Math.PI;
    const utcMinutes = isEvening
      ? solarNoonMin + 4 * haDeg
      : solarNoonMin - 4 * haDeg;
    return dayStartUtcMs + Math.round(utcMinutes * 60_000);
  }

  const sunriseMs = eventMs(-0.833, false);
  const sunsetMs = eventMs(-0.833, true);
  const morningBlueStartMs = eventMs(-6, false);
  const morningGoldenStartMs = eventMs(-4, false);
  const morningGoldenEndMs = eventMs(6, false);
  const eveningGoldenStartMs = eventMs(6, true);
  const eveningGoldenEndMs = eventMs(-4, true);
  const eveningBlueEndMs = eventMs(-6, true);

  return {
    sunrise: formatTimeInTz(sunriseMs, timeZone),
    sunset: formatTimeInTz(sunsetMs, timeZone),
    morningGoldenStart: formatTimeInTz(morningGoldenStartMs, timeZone),
    morningGoldenEnd: formatTimeInTz(morningGoldenEndMs, timeZone),
    eveningGoldenStart: formatTimeInTz(eveningGoldenStartMs, timeZone),
    eveningGoldenEnd: formatTimeInTz(eveningGoldenEndMs, timeZone),
    morningBlueStart: formatTimeInTz(morningBlueStartMs, timeZone),
    eveningBlueEnd: formatTimeInTz(eveningBlueEndMs, timeZone),
    eveningGoldenStartMs,
    eveningGoldenEndMs,
    morningGoldenStartMs,
    morningGoldenEndMs,
    locationLabel: point.label,
  };
}

export function checkGoldenHourOverlap(
  startIsoOrLocal: string | Date | null | undefined,
  endIsoOrLocal: string | Date | null | undefined,
  sun: SunEphemeris | null
): "morning" | "evening" | null {
  if (!startIsoOrLocal || !sun) return null;
  const start =
    typeof startIsoOrLocal === "string"
      ? new Date(startIsoOrLocal)
      : startIsoOrLocal;
  if (Number.isNaN(start.getTime())) return null;
  const startMs = start.getTime();
  const parsedEnd = endIsoOrLocal
    ? typeof endIsoOrLocal === "string"
      ? new Date(endIsoOrLocal)
      : endIsoOrLocal
    : null;
  const endMs =
    parsedEnd && !Number.isNaN(parsedEnd.getTime()) && parsedEnd.getTime() > startMs
      ? parsedEnd.getTime()
      : startMs + 90 * 60_000;

  if (
    sun.eveningGoldenStartMs !== null &&
    sun.eveningGoldenEndMs !== null &&
    startMs <= sun.eveningGoldenEndMs &&
    endMs >= sun.eveningGoldenStartMs
  ) {
    return "evening";
  }

  if (
    sun.morningGoldenStartMs !== null &&
    sun.morningGoldenEndMs !== null &&
    startMs <= sun.morningGoldenEndMs &&
    endMs >= sun.morningGoldenStartMs
  ) {
    return "morning";
  }

  return null;
}

export function describeWmoWeather(code: number): { emoji: string; labelUk: string } {
  if (code === 0) return { emoji: "☀️", labelUk: "Ясно" };
  if (code === 1 || code === 2) return { emoji: "🌤", labelUk: "Мінлива хмарність" };
  if (code === 3) return { emoji: "☁️", labelUk: "Хмарно (м’яке світло)" };
  if (code === 45 || code === 48) return { emoji: "🌫", labelUk: "Туман" };
  if (code >= 51 && code <= 57) return { emoji: "🌦", labelUk: "Мряка" };
  if (code >= 61 && code <= 67) return { emoji: "🌧", labelUk: "Дощ" };
  if (code >= 71 && code <= 77) return { emoji: "❄️", labelUk: "Сніг" };
  if (code >= 80 && code <= 82) return { emoji: "🌦", labelUk: "Злива" };
  if (code >= 85 && code <= 86) return { emoji: "🌨", labelUk: "Снігопад" };
  if (code >= 95) return { emoji: "⛈", labelUk: "Гроза" };
  return { emoji: "🌤", labelUk: "Погода" };
}
