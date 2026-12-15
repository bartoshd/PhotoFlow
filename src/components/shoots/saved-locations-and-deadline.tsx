"use client";

import { useState, useTransition } from "react";
import { Check, Star, X } from "lucide-react";
import {
  createSavedLocationAction,
  deleteSavedLocationAction,
  type SavedLocationDto,
} from "@/app/actions/shoots";
import { cn } from "@/lib/utils";

export const DEADLINE_PRESET_DAYS = [3, 7, 14, 30] as const;

export function addDaysToLocalInputDate(
  startDateTimeLocal: string,
  days: number
): string {
  const m = startDateTimeLocal.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  d.setUTCDate(d.getUTCDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function DeadlinePresetsRow({
  activeOffset,
  onSelectPreset,
}: {
  activeOffset: number | null;
  onSelectPreset: (days: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1 pt-0.5">
      {DEADLINE_PRESET_DAYS.map((days) => {
        const active = activeOffset === days;
        return (
          <button
            key={days}
            type="button"
            onClick={() => onSelectPreset(days)}
            title="При перенесенні дати зйомки дедлайн зсунеться автоматично"
            className={cn(
              "rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] transition-colors",
              active
                ? "border-[var(--brand-orange-text)] bg-secondary font-semibold text-[var(--brand-orange-text)]"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            )}
          >
            +{days}д
          </button>
        );
      })}
      {activeOffset ? (
        <span className="text-[10px] text-muted-foreground">
          авто-зсув +{activeOffset} дн.
        </span>
      ) : null}
    </div>
  );
}

export function SavedLocationsBar({
  locations,
  currentName,
  currentAddress,
  currentMapsUrl,
  onPick,
}: {
  locations: SavedLocationDto[];
  currentName: string;
  currentAddress: string;
  currentMapsUrl: string;
  onPick: (loc: SavedLocationDto) => void;
}) {
  const [list, setList] = useState<SavedLocationDto[]>(locations);
  const [justSaved, setJustSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  const canSave = currentName.trim().length >= 2;

  function handleSaveCurrent() {
    if (!canSave || isPending) return;
    startTransition(async () => {
      const res = await createSavedLocationAction({
        name: currentName.trim(),
        address: currentAddress.trim() || undefined,
        mapsUrl: currentMapsUrl.trim() || undefined,
      });
      if (res.ok && res.data) {
        const saved = res.data;
        setList((prev) => {
          const filtered = prev.filter((item) => item.id !== saved.id);
          return [saved, ...filtered];
        });
        setJustSaved(true);
        setTimeout(() => setJustSaved(false), 1800);
      }
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      const res = await deleteSavedLocationAction(id);
      if (res.ok) {
        setList((prev) => prev.filter((item) => item.id !== id));
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-1.5 border bg-secondary/35 px-2.5 py-1.5 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
          <Star className="h-3 w-3 text-[var(--brand-orange-text)]" />
          <span>Мої локації:</span>
        </span>
        {list.length === 0 ? (
          <span className="text-[11px] text-muted-foreground">
            немає збережених (заповніть назву й натисніть «Зберегти ★»)
          </span>
        ) : (
          list.map((loc) => (
            <span
              key={loc.id}
              className="inline-flex items-center border bg-background text-[11px]"
            >
              <button
                type="button"
                onClick={() => onPick(loc)}
                className="px-2 py-0.5 hover:bg-muted"
                title={loc.address || loc.name}
              >
                {loc.name}
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={() => handleDelete(loc.id)}
                className="border-l px-1 py-0.5 text-muted-foreground hover:text-destructive"
                title="Видалити зі збережених"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          ))
        )}
      </div>

      {canSave ? (
        <button
          type="button"
          disabled={isPending}
          onClick={handleSaveCurrent}
          className="inline-flex items-center gap-1 rounded-[4px] border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:border-[var(--brand-orange-text)]"
        >
          {justSaved ? (
            <>
              <Check className="h-3 w-3 text-emerald-600" />
              <span>Збережено</span>
            </>
          ) : (
            <>
              <Star className="h-3 w-3 fill-[var(--brand-orange-text)] text-[var(--brand-orange-text)]" />
              <span>Зберегти ★</span>
            </>
          )}
        </button>
      ) : null}
    </div>
  );
}

export function GearProgressRing({
  checked,
  total,
  compact = false,
}: {
  checked: number;
  total: number;
  compact?: boolean;
}) {
  if (total <= 0) return null;
  const pct = Math.min(1, Math.max(0, checked / total));
  const done = checked >= total;
  const radius = 5;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ * (1 - pct);

  return (
    <span
      title={`Збір техніки: ${checked} з ${total}`}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 font-mono",
        compact ? "text-[10px]" : "border px-1.5 py-0.5 text-[11px]",
        done
          ? "border-emerald-500/50 text-emerald-700 dark:text-emerald-400"
          : "border-amber-500/50 text-amber-800 dark:text-amber-300"
      )}
    >
      <svg className="h-3.5 w-3.5 -rotate-90" viewBox="0 0 14 14">
        <circle
          cx="7"
          cy="7"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeOpacity={0.22}
          strokeWidth="2"
        />
        <circle
          cx="7"
          cy="7"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          strokeLinecap="butt"
        />
      </svg>
      <span>
        {checked}/{total}
      </span>
    </span>
  );
}
