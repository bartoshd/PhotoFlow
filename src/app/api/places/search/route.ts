import { NextResponse, type NextRequest } from "next/server";
import { getAdminSession } from "@/lib/server-auth";

export interface PlaceSuggestion {
  id: string;
  title: string;
  subtitle: string;
  address: string;
  mapsUrl: string;
  lat: number;
  lon: number;
}

const cache = new Map<string, { items: PlaceSuggestion[]; ts: number }>();
const CACHE_TTL_MS = 10 * 60 * 1000;

function buildMapsUrl(lat: number, lon: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lon.toFixed(6)}`;
}

async function searchPhoton(query: string): Promise<PlaceSuggestion[]> {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=6`;
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) return [];

  const data = (await res.json()) as {
    features?: Array<{
      geometry?: { coordinates?: [number, number] };
      properties?: {
        osm_id?: number;
        name?: string;
        street?: string;
        housenumber?: string;
        postcode?: string;
        city?: string;
        town?: string;
        village?: string;
        state?: string;
        country?: string;
      };
    }>;
  };

  const results: PlaceSuggestion[] = [];
  const seen = new Set<string>();

  for (const f of data.features ?? []) {
    const coords = f.geometry?.coordinates;
    const p = f.properties;
    if (!coords || coords.length < 2 || !p) continue;
    const [lon, lat] = coords;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;

    const streetLine = [p.street, p.housenumber].filter(Boolean).join(" ").trim();
    const cityName = p.city || p.town || p.village || "";
    const title = p.name || streetLine || cityName || query;
    const addressParts = Array.from(
      new Set(
        [
          p.name && streetLine && p.name !== streetLine
            ? `${p.name}, ${streetLine}`
            : p.name || streetLine,
          [p.postcode, cityName].filter(Boolean).join(" ").trim(),
          p.country,
        ].filter(Boolean)
      )
    );
    const address = addressParts.join(", ");
    if (!address) continue;

    const dedupKey = `${title.toLowerCase()}::${address.toLowerCase()}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    const subtitle = [streetLine, [p.postcode, cityName].filter(Boolean).join(" "), p.country]
      .filter(Boolean)
      .join(", ");

    results.push({
      id: `photon-${p.osm_id ?? results.length}-${lat.toFixed(4)}-${lon.toFixed(4)}`,
      title,
      subtitle: subtitle || address,
      address,
      mapsUrl: buildMapsUrl(lat, lon),
      lat,
      lon,
    });
  }

  return results;
}

async function searchNominatim(query: string): Promise<PlaceSuggestion[]> {
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=jsonv2&addressdetails=1&limit=6`;
  const res = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "PhotoFlow-CRM/1.0",
    },
    signal: AbortSignal.timeout(4500),
  });
  if (!res.ok) return [];

  const rows = (await res.json()) as Array<{
    place_id: number;
    display_name: string;
    name?: string;
    lat: string;
    lon: string;
  }>;

  return rows
    .map((r) => {
      const lat = Number(r.lat);
      const lon = Number(r.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
      const parts = r.display_name.split(",").map((s) => s.trim());
      const title = r.name || parts[0] || query;
      const compactAddress = parts.slice(0, 4).join(", ");
      return {
        id: `nom-${r.place_id}`,
        title,
        subtitle: compactAddress,
        address: compactAddress,
        mapsUrl: buildMapsUrl(lat, lon),
        lat,
        lon,
      };
    })
    .filter((x): x is PlaceSuggestion => x !== null);
}

export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (query.length < 3) {
    return NextResponse.json({ suggestions: [] });
  }

  const cacheKey = query.toLowerCase();
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return NextResponse.json({ suggestions: cached.items });
  }

  let items: PlaceSuggestion[] = [];
  try {
    items = await searchPhoton(query);
    if (items.length === 0) {
      items = await searchNominatim(query);
    }
  } catch {
    try {
      items = await searchNominatim(query);
    } catch {
      items = [];
    }
  }

  if (items.length > 0) {
    cache.set(cacheKey, { items, ts: Date.now() });
  }

  return NextResponse.json({ suggestions: items });
}
