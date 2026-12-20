"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, MapPin } from "lucide-react";
import type { PlaceSuggestion } from "@/app/api/places/search/route";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function LocationAutocompleteInput({
  id,
  name,
  value,
  onChange,
  onPickPlace,
  placeholder = "Почніть вводити вулицю, площу або місто...",
  className,
}: {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  onPickPlace: (place: PlaceSuggestion) => void;
  placeholder?: string;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const skipNextFetchRef = useRef(false);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }

    const q = value.trim();
    if (q.length < 3 || !open) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/places/search?q=${encodeURIComponent(q)}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          setSuggestions([]);
          return;
        }
        const data = (await res.json()) as { suggestions?: PlaceSuggestion[] };
        setSuggestions(data.suggestions ?? []);
        setActiveIndex(-1);
      } catch {
        // ignore abort / transient error
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, open]);

  function handleSelect(item: PlaceSuggestion) {
    skipNextFetchRef.current = true;
    onChange(item.address);
    onPickPlace(item);
    setOpen(false);
    setSuggestions([]);
  }

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <div className="relative">
        <Input
          id={id}
          name={name}
          value={value}
          autoComplete="off"
          onFocus={() => {
            if (value.trim().length >= 3) setOpen(true);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (!open || suggestions.length === 0) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActiveIndex((prev) =>
                prev + 1 < suggestions.length ? prev + 1 : 0
              );
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiveIndex((prev) =>
                prev - 1 >= 0 ? prev - 1 : suggestions.length - 1
              );
            } else if (e.key === "Enter" && activeIndex >= 0) {
              e.preventDefault();
              handleSelect(suggestions[activeIndex]);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          placeholder={placeholder}
          className="pr-8"
        />
        {loading ? (
          <Loader2 className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-muted-foreground" />
        ) : null}
      </div>

      {open && suggestions.length > 0 ? (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-60 overflow-y-auto rounded-[6px] border bg-popover p-1 text-popover-foreground shadow-lg">
          {suggestions.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                handleSelect(item);
              }}
              className={cn(
                "flex w-full items-start gap-2 rounded-[4px] px-2.5 py-2 text-left text-xs transition-colors",
                idx === activeIndex
                  ? "bg-secondary text-foreground"
                  : "hover:bg-muted"
              )}
            >
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brand-orange-text)]" />
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">
                  {item.title}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {item.subtitle}
                </p>
              </div>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
