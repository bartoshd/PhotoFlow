"use client";

import { useEffect, useState } from "react";
import { CheckSquare, MapPin, Phone, Square, WifiOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDateTimeUk } from "@/lib/utils";

interface OfflineShootItem {
  id: string;
  title: string;
  startTime: string;
  locationName: string | null;
  locationAddress: string | null;
  locationMapsUrl: string | null;
  clientName: string;
  clientPhone: string | null;
  clientTelegram: string | null;
  gear: Array<{ id: string; name: string; isChecked: boolean }>;
}

interface OfflineFieldPack {
  syncedAt: string;
  shoots: OfflineShootItem[];
}

const STORAGE_KEY = "photoflow_field_pack_v1";

export function OfflineFieldSync() {
  const [isOffline, setIsOffline] = useState(false);
  const [pack, setPack] = useState<OfflineFieldPack | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        setPack(JSON.parse(raw) as OfflineFieldPack);
      }
    } catch {
      // ignore storage errors
    }

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const syncNow = () => {
      if (!navigator.onLine) return;
      fetch("/api/offline-pack", { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<OfflineFieldPack>) : null))
        .then((data) => {
          if (!data) return;
          setPack(data);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
          } catch {
            // ignore quota errors
          }
        })
        .catch(() => {});
    };

    const handleOnline = () => {
      setIsOffline(false);
      syncNow();
    };
    const handleOffline = () => setIsOffline(true);

    setIsOffline(!navigator.onLine);
    syncNow();

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  function toggleLocalGear(shootId: string, gearId: string) {
    setPack((prev) => {
      if (!prev) return prev;
      const next: OfflineFieldPack = {
        ...prev,
        shoots: prev.shoots.map((s) =>
          s.id !== shootId
            ? s
            : {
                ...s,
                gear: s.gear.map((g) =>
                  g.id === gearId ? { ...g, isChecked: !g.isChecked } : g
                ),
              }
        ),
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  return (
    <>
      {isOffline ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border border-amber-500/60 bg-amber-50 px-3 py-2 text-xs text-amber-950 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>
              <strong>Офлайн-режим:</strong> доступні кешовані зйомки на виїзд (
              {pack?.shoots.length ?? 0})
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 bg-background text-xs"
            onClick={() => setDrawerOpen(true)}
          >
            Відкрити офлайн-картку
          </Button>
        </div>
      ) : null}

      {drawerOpen && pack ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="max-h-[85vh] w-full max-w-xl space-y-4 overflow-y-auto border bg-card p-5 text-card-foreground"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="text-base font-semibold">
                  Офлайн-картка виїзних зйомок
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Останній знімок: {formatDateTimeUk(pack.syncedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {pack.shoots.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Найближчих зйомок на 14 днів у кеші немає.
              </p>
            ) : (
              <div className="space-y-3">
                {pack.shoots.map((s) => (
                  <div key={s.id} className="space-y-2 border p-3 text-xs">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold">{s.title}</span>
                      <span className="font-mono text-muted-foreground">
                        {formatDateTimeUk(s.startTime)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
                      <span>{s.clientName}</span>
                      {s.clientPhone ? (
                        <a
                          href={`tel:${s.clientPhone.replace(/[^\d+]/g, "")}`}
                          className="inline-flex items-center gap-1 font-medium text-foreground underline"
                        >
                          <Phone className="h-3 w-3" />
                          {s.clientPhone}
                        </a>
                      ) : null}
                      {s.locationName || s.locationAddress ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {s.locationName || s.locationAddress}
                        </span>
                      ) : null}
                    </div>
                    {s.gear.length > 0 ? (
                      <div className="space-y-1 border-t pt-2">
                        <p className="font-medium text-muted-foreground">
                          Техніка ({s.gear.filter((g) => g.isChecked).length}/
                          {s.gear.length}):
                        </p>
                        <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                          {s.gear.map((g) => (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => toggleLocalGear(s.id, g.id)}
                              className="flex items-center gap-1.5 text-left"
                            >
                              {g.isChecked ? (
                                <CheckSquare className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              ) : (
                                <Square className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                              )}
                              <span
                                className={
                                  g.isChecked
                                    ? "line-through text-muted-foreground"
                                    : ""
                                }
                              >
                                {g.name}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
