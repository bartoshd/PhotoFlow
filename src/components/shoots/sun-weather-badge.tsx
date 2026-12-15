"use client";

import { useEffect, useMemo, useState } from "react";
import { CloudSun, Sparkles, Sunrise, Sunset } from "lucide-react";
import {
  checkGoldenHourOverlap,
  computeSunEphemeris,
  resolveLocationCoords,
} from "@/lib/sun-weather";
import { getRuntimeStudioTimezone } from "@/lib/timezone";
import { cn, toDateInputValue } from "@/lib/utils";

interface WeatherApiPayload {
  available: boolean;
  tempMin?: number;
  tempMax?: number;
  precipProb?: number | null;
  emoji?: string;
  labelUk?: string;
  resolvedPlace?: string;
  lat?: number;
  lon?: number;
}

export function SunWeatherBadge({
  dateOrIso,
  endTimeIso,
  locationName,
  locationAddress,
  locationMapsUrl,
  studioAddress,
  timeZone,
  checkTimeOverlap = false,
  compact = false,
  className,
}: {
  dateOrIso?: string | Date | null;
  endTimeIso?: string | Date | null;
  locationName?: string | null;
  locationAddress?: string | null;
  locationMapsUrl?: string | null;
  studioAddress?: string | null;
  timeZone?: string;
  checkTimeOverlap?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const tz = timeZone || getRuntimeStudioTimezone();
  const ymd = useMemo(() => {
    if (!dateOrIso) return "";
    if (typeof dateOrIso === "string" && /^\d{4}-\d{2}-\d{2}/.test(dateOrIso)) {
      return dateOrIso.slice(0, 10);
    }
    return toDateInputValue(dateOrIso, tz);
  }, [dateOrIso, tz]);

  const basePoint = useMemo(
    () =>
      resolveLocationCoords({
        mapsUrl: locationMapsUrl,
        locationAddress,
        locationName,
        studioAddress,
        timeZone: tz,
      }),
    [locationMapsUrl, locationAddress, locationName, studioAddress, tz]
  );

  const [weather, setWeather] = useState<WeatherApiPayload | null>(null);

  const geoQuery = useMemo(() => {
    if (basePoint.fromMapsUrl) return "";
    const addr = locationAddress?.trim();
    if (addr && addr.length >= 3) return addr;
    return "";
  }, [basePoint.fromMapsUrl, locationAddress]);

  useEffect(() => {
    if (!ymd) {
      setWeather(null);
      return;
    }
    const targetMs = Date.parse(`${ymd}T12:00:00Z`);
    const diffDays = (targetMs - Date.now()) / 86_400_000;
    if (!Number.isFinite(diffDays) || diffDays < -1.5 || diffDays > 15.5) {
      setWeather(null);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      const qs = new URLSearchParams({
        date: ymd,
        lat: String(basePoint.lat),
        lon: String(basePoint.lon),
        label: basePoint.label,
      });
      if (geoQuery) qs.set("q", geoQuery);

      fetch(`/api/weather?${qs.toString()}`, {
        signal: controller.signal,
      })
        .then((r) => (r.ok ? (r.json() as Promise<WeatherApiPayload>) : null))
        .then((data) => {
          if (data?.available) setWeather(data);
          else setWeather(null);
        })
        .catch(() => {});
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [ymd, basePoint.lat, basePoint.lon, basePoint.label, geoQuery]);

  const effectivePoint = useMemo(() => {
    if (weather?.lat !== undefined && weather?.lon !== undefined) {
      return {
        lat: weather.lat,
        lon: weather.lon,
        label: weather.resolvedPlace || basePoint.label,
      };
    }
    return basePoint;
  }, [weather, basePoint]);

  const sun = useMemo(() => {
    if (!ymd) return null;
    return computeSunEphemeris(ymd, effectivePoint, tz);
  }, [ymd, effectivePoint, tz]);

  const goldenOverlap = useMemo(() => {
    if (!checkTimeOverlap || !dateOrIso) return null;
    return checkGoldenHourOverlap(dateOrIso, endTimeIso, sun);
  }, [checkTimeOverlap, dateOrIso, endTimeIso, sun]);

  if (!ymd || !sun) return null;

  if (compact) {
    return (
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted-foreground",
          className
        )}
      >
        {sun.eveningGoldenStart && sun.eveningGoldenEnd ? (
          <span className="inline-flex items-center gap-1 font-medium text-amber-800 dark:text-amber-300">
            <Sparkles className="h-3 w-3 text-[var(--brand-orange-text)]" />
            <span>
              Золота година {sun.eveningGoldenStart}–{sun.eveningGoldenEnd}
            </span>
          </span>
        ) : null}
        {weather?.available ? (
          <span>
            {weather.emoji} {weather.tempMin}°..{weather.tempMax}°C
            {weather.precipProb !== null && weather.precipProb !== undefined
              ? ` · опади ${weather.precipProb}%`
              : ""}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "space-y-1.5 rounded-[6px] border bg-secondary/40 px-3 py-2 text-xs",
        goldenOverlap && "border-[var(--brand-orange-text)]/45 bg-secondary/75",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {sun.eveningGoldenStart && sun.eveningGoldenEnd ? (
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <Sparkles className="h-3.5 w-3.5 text-[var(--brand-orange-text)]" />
              <span>
                Золота година:{" "}
                {sun.morningGoldenStart && sun.morningGoldenEnd
                  ? `${sun.morningGoldenStart}–${sun.morningGoldenEnd} · `
                  : ""}
                <strong>
                  {sun.eveningGoldenStart}–{sun.eveningGoldenEnd}
                </strong>
              </span>
            </span>
          ) : null}

          {sun.sunrise && sun.sunset ? (
            <span className="inline-flex items-center gap-1 text-muted-foreground">
              <Sunrise className="h-3.5 w-3.5" />
              <span>{sun.sunrise}</span>
              <Sunset className="ml-1 h-3.5 w-3.5" />
              <span>{sun.sunset}</span>
              {sun.eveningBlueEnd ? (
                <span className="text-[11px]">
                  (синя до {sun.eveningBlueEnd})
                </span>
              ) : null}
            </span>
          ) : null}
        </div>

        <span className="font-mono text-[10px] text-muted-foreground">
          {sun.locationLabel}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        {weather?.available ? (
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <CloudSun className="h-3.5 w-3.5 text-foreground" />
            <span>
              {weather.emoji} <strong>{weather.labelUk}</strong>:{" "}
              {weather.tempMin}°..{weather.tempMax}°C
              {weather.precipProb !== null && weather.precipProb !== undefined
                ? ` · імовірність опадів ${weather.precipProb}%`
                : ""}
            </span>
          </span>
        ) : (
          <span className="text-[11px] text-muted-foreground">
            Астрономічне світло розраховано точно на обрану дату (прогноз погоди доступний за 15 днів).
          </span>
        )}

        {goldenOverlap ? (
          <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--brand-orange-text)]/35 bg-card px-2 py-0.5 text-[10px] font-medium text-[var(--brand-orange-text)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FF6600]" />
            {goldenOverlap === "evening"
              ? "Час зйомки потрапляє у вечірню Золоту годину"
              : "Час зйомки потрапляє у ранкову Золоту годину"}
          </span>
        ) : null}
      </div>
    </div>
  );
}
