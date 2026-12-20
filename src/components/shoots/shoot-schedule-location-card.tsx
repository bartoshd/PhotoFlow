"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Check, Clock, ExternalLink, MapPin, Pencil, X } from "lucide-react";
import {
  updateShootScheduleLocationAction,
  type SavedLocationDto,
} from "@/app/actions/shoots";
import {
  DeadlinePresetsRow,
  SavedLocationsBar,
  addDaysToLocalInputDate,
} from "@/components/shoots/saved-locations-and-deadline";
import { LocationAutocompleteInput } from "@/components/shoots/location-autocomplete";
import { SunWeatherBadge } from "@/components/shoots/sun-weather-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { uk } from "@/lib/i18n/uk";
import {
  addHoursToDateTimeLocal,
  formatDateTimeUk,
  formatDateUk,
  resolveShootLocationDisplay,
  syncEndDateWithStartDate,
  toDateInputValue,
  toDateTimeLocalValue,
} from "@/lib/utils";

export function ShootScheduleLocationCard({
  shootId,
  startTime,
  endTime,
  deliveryDeadline,
  deadlineDaysOffset = null,
  locationName,
  locationAddress,
  locationMapsUrl,
  savedLocations = [],
  studioAddress = null,
}: {
  shootId: string;
  startTime: string;
  endTime: string | null;
  deliveryDeadline: string | null;
  deadlineDaysOffset?: number | null;
  locationName: string | null;
  locationAddress: string | null;
  locationMapsUrl: string | null;
  savedLocations?: SavedLocationDto[];
  studioAddress?: string | null;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const initialStart = toDateTimeLocalValue(startTime);
  const [startVal, setStartVal] = useState(initialStart);
  const [endVal, setEndVal] = useState(
    endTime
      ? toDateTimeLocalValue(endTime)
      : addHoursToDateTimeLocal(initialStart, 2)
  );
  const [deadlineVal, setDeadlineVal] = useState(
    toDateInputValue(deliveryDeadline)
  );
  const [deadlineOffset, setDeadlineOffset] = useState<number | null>(
    deadlineDaysOffset
  );
  const [clearOffset, setClearOffset] = useState(false);
  const [locName, setLocName] = useState(locationName ?? "");
  const [locAddr, setLocAddr] = useState(locationAddress ?? "");
  const [locMaps, setLocMaps] = useState(locationMapsUrl ?? "");

  const locationDisplay = resolveShootLocationDisplay({
    locationName,
    locationAddress,
    locationMapsUrl,
    emptyLabel: "Локація не вказана",
  });

  function handleSave(formData: FormData) {
    setError(null);
    if (deadlineOffset) {
      formData.set("deadlineDaysOffset", String(deadlineOffset));
    }
    if (clearOffset) {
      formData.set("clearDeadlineOffset", "1");
    }
    startTransition(async () => {
      const res = await updateShootScheduleLocationAction(shootId, formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setEditing(false);
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <CardTitle className="text-base">Дата, час та локація</CardTitle>
        {!editing ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => {
              setError(null);
              const nextStart = toDateTimeLocalValue(startTime);
              setStartVal(nextStart);
              setEndVal(
                endTime
                  ? toDateTimeLocalValue(endTime)
                  : addHoursToDateTimeLocal(nextStart, 2)
              );
              setDeadlineVal(toDateInputValue(deliveryDeadline));
              setDeadlineOffset(deadlineDaysOffset);
              setClearOffset(false);
              setLocName(locationName ?? "");
              setLocAddr(locationAddress ?? "");
              setLocMaps(locationMapsUrl ?? "");
              setEditing(true);
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Змінити</span>
          </Button>
        ) : null}
      </CardHeader>

      <CardContent className="text-sm">
        {!editing ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span>
                Початок: <strong>{formatDateTimeUk(startTime)}</strong>
                {endTime ? ` — ${formatDateTimeUk(endTime)}` : ""}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span>
                {uk.shoots.fields.deliveryDeadline}:{" "}
                <strong>{formatDateUk(deliveryDeadline)}</strong>
              </span>
              {deadlineDaysOffset ? (
                <span className="border bg-secondary/50 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                  +{deadlineDaysOffset} дн. (авто-зсув)
                </span>
              ) : null}
            </div>

            <SunWeatherBadge
              dateOrIso={startTime}
              endTimeIso={endTime}
              locationName={locationName}
              locationAddress={locationAddress}
              locationMapsUrl={locationMapsUrl}
              studioAddress={studioAddress}
              checkTimeOverlap
            />

            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="space-y-1">
                <p className={locationDisplay.hasAny ? "font-medium" : "text-muted-foreground"}>
                  {locationDisplay.heading}
                </p>
                {locationDisplay.subline ? (
                  <p className="text-xs text-muted-foreground">
                    {locationDisplay.subline}
                  </p>
                ) : null}
                {locationMapsUrl ? (
                  <a
                    href={locationMapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand-orange-text)] hover:underline"
                  >
                    <span>Відкрити на карті</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        ) : (
          <form action={handleSave} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="quick-start" className="text-xs">
                  {uk.shoots.fields.startTime} *
                </Label>
                <Input
                  id="quick-start"
                  name="startTime"
                  type="datetime-local"
                  required
                  value={startVal}
                  onChange={(e) => {
                    const prevStart = startVal;
                    const nextStart = e.target.value;
                    setStartVal(nextStart);
                    setEndVal((prevEnd) =>
                      syncEndDateWithStartDate(prevStart, nextStart, prevEnd)
                    );
                    if (deadlineOffset) {
                      const nextDl = addDaysToLocalInputDate(
                        nextStart,
                        deadlineOffset
                      );
                      if (nextDl) setDeadlineVal(nextDl);
                    }
                  }}
                />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="quick-end" className="text-xs">
                    {uk.shoots.fields.endTime}
                  </Label>
                  {endVal ? (
                    <button
                      type="button"
                      onClick={() => setEndVal("")}
                      className="text-[11px] text-muted-foreground hover:text-foreground"
                    >
                      Очистити
                    </button>
                  ) : startVal ? (
                    <button
                      type="button"
                      onClick={() =>
                        setEndVal(addHoursToDateTimeLocal(startVal, 2))
                      }
                      className="text-[11px] text-[var(--brand-orange-text)] hover:underline"
                    >
                      Той самий день (+2г)
                    </button>
                  ) : null}
                </div>
                <Input
                  id="quick-end"
                  name="endTime"
                  type="datetime-local"
                  value={endVal}
                  onChange={(e) => setEndVal(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="quick-deadline" className="text-xs">
                  {uk.shoots.fields.deliveryDeadline}
                </Label>
                <Input
                  id="quick-deadline"
                  name="deliveryDeadline"
                  type="date"
                  value={deadlineVal}
                  onChange={(e) => {
                    setDeadlineVal(e.target.value);
                    setDeadlineOffset(null);
                    setClearOffset(true);
                  }}
                />
                <DeadlinePresetsRow
                  activeOffset={deadlineOffset}
                  onSelectPreset={(days) => {
                    setDeadlineOffset(days);
                    setClearOffset(false);
                    const nextDl = addDaysToLocalInputDate(startVal, days);
                    if (nextDl) setDeadlineVal(nextDl);
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="quick-loc-name" className="text-xs">
                  {uk.shoots.fields.locationName}
                </Label>
                <Input
                  id="quick-loc-name"
                  name="locationName"
                  value={locName}
                  onChange={(e) => setLocName(e.target.value)}
                  placeholder="Напр. Театр у Кельні / Парк"
                />
              </div>
            </div>

            <SunWeatherBadge
              dateOrIso={startVal}
              endTimeIso={endVal || null}
              locationName={locName}
              locationAddress={locAddr}
              locationMapsUrl={locMaps}
              studioAddress={studioAddress}
              checkTimeOverlap
            />

            <SavedLocationsBar
              locations={savedLocations}
              currentName={locName}
              currentAddress={locAddr}
              currentMapsUrl={locMaps}
              onPick={(loc) => {
                setLocName(loc.name);
                setLocAddr(loc.address ?? "");
                setLocMaps(loc.mapsUrl ?? "");
              }}
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="quick-loc-addr" className="text-xs">
                  {uk.shoots.fields.locationAddress}
                </Label>
                <LocationAutocompleteInput
                  id="quick-loc-addr"
                  name="locationAddress"
                  value={locAddr}
                  onChange={setLocAddr}
                  onPickPlace={(place) => {
                    if (!locName.trim()) {
                      setLocName(place.title);
                    }
                    setLocMaps(place.mapsUrl);
                  }}
                  placeholder="Почніть вводити вулицю, площу або місто..."
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="quick-loc-maps" className="text-xs">
                  {uk.shoots.fields.locationMapsUrl}
                </Label>
                <Input
                  id="quick-loc-maps"
                  name="locationMapsUrl"
                  type="url"
                  value={locMaps}
                  onChange={(e) => setLocMaps(e.target.value)}
                  placeholder="https://maps.app.goo.gl/..."
                />
              </div>
            </div>

            {error ? (
              <p className="text-xs text-destructive" role="alert">
                {error}
              </p>
            ) : null}

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1"
                onClick={() => setEditing(false)}
                disabled={isPending}
              >
                <X className="h-3.5 w-3.5" />
                <span>{uk.common.cancel}</span>
              </Button>
              <Button type="submit" size="sm" className="gap-1" disabled={isPending}>
                <Check className="h-3.5 w-3.5" />
                <span>{isPending ? uk.common.saving : uk.common.save}</span>
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
