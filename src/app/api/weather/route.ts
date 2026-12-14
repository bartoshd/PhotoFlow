import { NextResponse, type NextRequest } from "next/server";
import { describeWmoWeather } from "@/lib/sun-weather";

const geocodeCache = new Map<
  string,
  { lat: number; lon: number; name: string; ts: number }
>();

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const date = sp.get("date")?.trim() ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ available: false }, { status: 200 });
  }

  // Open-Meteo standard forecast supports up to 16 days ahead
  const targetMs = Date.parse(`${date}T12:00:00Z`);
  const nowMs = Date.now();
  const diffDays = (targetMs - nowMs) / 86_400_000;
  if (!Number.isFinite(diffDays) || diffDays < -1.5 || diffDays > 15.5) {
    return NextResponse.json({ available: false, reason: "out_of_range" });
  }

  let lat = Number(sp.get("lat"));
  let lon = Number(sp.get("lon"));
  let resolvedPlace = sp.get("label")?.trim() || "";
  const query = sp.get("q")?.trim() || "";

  if (query.length >= 3) {
    const key = query.toLowerCase();
    const cached = geocodeCache.get(key);
    if (cached && nowMs - cached.ts < 86_400_000) {
      lat = cached.lat;
      lon = cached.lon;
      resolvedPlace = cached.name;
    } else {
      try {
        const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=uk&format=json`;
        const geoRes = await fetch(geoUrl, {
          next: { revalidate: 86400 },
          signal: AbortSignal.timeout(4000),
        });
        if (geoRes.ok) {
          const geoJson = (await geoRes.json()) as {
            results?: Array<{
              latitude: number;
              longitude: number;
              name: string;
              country_code?: string;
            }>;
          };
          const hit = geoJson.results?.[0];
          if (hit) {
            lat = hit.latitude;
            lon = hit.longitude;
            resolvedPlace = hit.country_code
              ? `${hit.name} (${hit.country_code})`
              : hit.name;
            geocodeCache.set(key, {
              lat,
              lon,
              name: resolvedPlace,
              ts: nowMs,
            });
          }
        }
      } catch {
        // fallback to provided lat/lon
      }
    }
  }

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return NextResponse.json({ available: false }, { status: 200 });
  }

  try {
    const weatherUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
      `&timezone=auto&start_date=${date}&end_date=${date}`;

    const res = await fetch(weatherUrl, {
      next: { revalidate: 1800 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      return NextResponse.json({ available: false }, { status: 200 });
    }

    const data = (await res.json()) as {
      daily?: {
        weather_code?: number[];
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
        precipitation_probability_max?: Array<number | null>;
      };
    };

    const code = data.daily?.weather_code?.[0];
    const tMax = data.daily?.temperature_2m_max?.[0];
    const tMin = data.daily?.temperature_2m_min?.[0];
    const precip = data.daily?.precipitation_probability_max?.[0] ?? null;

    if (tMax === undefined || tMin === undefined || code === undefined) {
      return NextResponse.json({ available: false }, { status: 200 });
    }

    const meta = describeWmoWeather(code);
    return NextResponse.json({
      available: true,
      tempMin: Math.round(tMin),
      tempMax: Math.round(tMax),
      precipProb: precip !== null ? Math.round(precip) : null,
      emoji: meta.emoji,
      labelUk: meta.labelUk,
      resolvedPlace,
      lat,
      lon,
    });
  } catch {
    return NextResponse.json({ available: false }, { status: 200 });
  }
}
