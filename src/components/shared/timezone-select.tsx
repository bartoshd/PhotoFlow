"use client";

import { useEffect, useMemo, useState } from "react";
import { POPULAR_STUDIO_TIMEZONES, getAllTimeZoneGroups } from "@/lib/timezone";
import { cn } from "@/lib/utils";

export function TimezoneSelect({
  id,
  name,
  value,
  defaultValue,
  onChange,
  className,
  includeCustomOption,
  customOptionValue = "__custom__",
}: {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (nextValue: string) => void;
  className?: string;
  includeCustomOption?: boolean;
  customOptionValue?: string;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const regionGroups = useMemo(
    () => (mounted ? getAllTimeZoneGroups() : []),
    [mounted]
  );

  const selectedVal = value ?? defaultValue;
  const isInPopular = POPULAR_STUDIO_TIMEZONES.some((tz) => tz.value === selectedVal);

  return (
    <select
      id={id}
      name={name}
      value={value}
      defaultValue={value === undefined ? defaultValue ?? "Europe/Berlin" : undefined}
      onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      className={cn(
        "flex h-10 w-full border border-input bg-background px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
        className
      )}
    >
      <optgroup label="Основні часові пояси">
        {POPULAR_STUDIO_TIMEZONES.map((tz) => (
          <option key={`popular-${tz.value}`} value={tz.value}>
            {tz.label}
          </option>
        ))}
        {!mounted && selectedVal && !isInPopular && selectedVal !== customOptionValue ? (
          <option value={selectedVal}>{selectedVal}</option>
        ) : null}
      </optgroup>

      {regionGroups.map((group) => (
        <optgroup key={group.region} label={`${group.region} (${group.zones.length})`}>
          {group.zones.map((tz) => (
            <option key={`${group.region}-${tz.value}`} value={tz.value}>
              {tz.label}
            </option>
          ))}
        </optgroup>
      ))}

      {includeCustomOption ? (
        <option value={customOptionValue}>
          Ввести інший IANA код вручну...
        </option>
      ) : null}
    </select>
  );
}
