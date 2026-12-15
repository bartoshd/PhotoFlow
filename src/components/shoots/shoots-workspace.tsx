"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import type { Currency, ShootStatus } from "@prisma/client";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  List,
  Lock,
  LockOpen,
  MapPin,
  Plus,
} from "lucide-react";
import {
  blockDateRangeAction,
  toggleBlockedDateAction,
  type SavedLocationDto,
} from "@/app/actions/shoots";
import type { SimpleClientOption } from "@/components/leads/lead-form-dialog";
import { CopyLinkButton } from "@/components/shared/copy-link-button";
import { ExportCsvButton } from "@/components/shared/export-csv-button";
import { ShootStatusBadge } from "@/components/shared/status-badge";
import { GearProgressRing } from "@/components/shoots/saved-locations-and-deadline";
import { ShootFormDialog } from "@/components/shoots/shoot-form-dialog";
import { SunWeatherBadge } from "@/components/shoots/sun-weather-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { uk } from "@/lib/i18n/uk";
import {
  cn,
  formatDateTimeUk,
  formatDateUk,
  formatMoney,
  toDateInputValue,
} from "@/lib/utils";

export interface ShootListItem {
  id: string;
  title: string;
  shootType: string | null;
  status: ShootStatus;
  clientId: string;
  clientName: string;
  startTime: string;
  endTime: string | null;
  deliveryDeadline: string | null;
  locationName: string | null;
  price: number;
  deposit: number;
  isDepositPaid: boolean;
  isFullyPaid: boolean;
  currency: Currency;
  sameCurrencyExpenses: number;
  gearTotal?: number;
  gearChecked?: number;
}

const WEEKDAYS_UK = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"];

function buildMonthGrid(year: number, month: number): Date[] {
  const firstOfMonth = new Date(year, month, 1);
  // Monday = 0, Sunday = 6
  const startDayOffset = (firstOfMonth.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - startDayOffset);

  const days: Date[] = [];
  for (let i = 0; i < 42; i++) {
    days.push(
      new Date(
        gridStart.getFullYear(),
        gridStart.getMonth(),
        gridStart.getDate() + i
      )
    );
  }
  return days;
}

function dayKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function ShootsWorkspace({
  shoots,
  clients,
  savedLocations = [],
  studioAddress = null,
  blockedDates = [],
  showPublicAvailability = false,
  calendarFeedPath,
}: {
  shoots: ShootListItem[];
  clients: SimpleClientOption[];
  savedLocations?: SavedLocationDto[];
  studioAddress?: string | null;
  blockedDates?: Array<{ ymd: string; note: string | null }>;
  showPublicAvailability?: boolean;
  calendarFeedPath: string;
}) {
  const now = new Date();
  const [cursor, setCursor] = useState({
    year: now.getFullYear(),
    month: now.getMonth(),
  });
  const [selectedDayKey, setSelectedDayKey] = useState<string>(() =>
    toDateInputValue(now)
  );
  const [blockedMap, setBlockedMap] = useState<Record<string, string | null>>(
    () => Object.fromEntries(blockedDates.map((b) => [b.ymd, b.note]))
  );
  const [rangeOpen, setRangeOpen] = useState(false);
  const [rangeFrom, setRangeFrom] = useState(() => toDateInputValue(now));
  const [rangeTo, setRangeTo] = useState(() => toDateInputValue(now));
  const [rangeNote, setRangeNote] = useState("Заглушка / Вихідний");
  const [isBlockPending, startBlockTransition] = useTransition();

  function handleToggleBlockDay(ymd: string) {
    const wasBlocked = Object.prototype.hasOwnProperty.call(blockedMap, ymd);
    setBlockedMap((prev) => {
      const copy = { ...prev };
      if (wasBlocked) delete copy[ymd];
      else copy[ymd] = "Заглушка";
      return copy;
    });
    startBlockTransition(async () => {
      const res = await toggleBlockedDateAction(ymd, "Заглушка");
      if (!res.ok) {
        setBlockedMap((prev) => {
          const copy = { ...prev };
          if (wasBlocked) copy[ymd] = "Заглушка";
          else delete copy[ymd];
          return copy;
        });
      }
    });
  }

  function handleBlockRange(e: React.FormEvent) {
    e.preventDefault();
    if (!rangeFrom || !rangeTo || rangeTo < rangeFrom) return;
    startBlockTransition(async () => {
      const res = await blockDateRangeAction({
        fromYmd: rangeFrom,
        toYmd: rangeTo,
        note: rangeNote,
      });
      if (res.ok) {
        const startMs = Date.parse(`${rangeFrom}T00:00:00Z`);
        const endMs = Date.parse(`${rangeTo}T00:00:00Z`);
        const days = Math.min(120, Math.round((endMs - startMs) / 86_400_000));
        setBlockedMap((prev) => {
          const copy = { ...prev };
          const pad = (n: number) => String(n).padStart(2, "0");
          for (let i = 0; i <= days; i++) {
            const d = new Date(startMs + i * 86_400_000);
            const k = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
            copy[k] = rangeNote || "Заглушка";
          }
          return copy;
        });
        setRangeOpen(false);
      }
    });
  }
  const [statusFilter, setStatusFilter] = useState<"ALL" | ShootStatus>("ALL");
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddStart, setQuickAddStart] = useState<string | undefined>();
  const [quickAddClientId, setQuickAddClientId] = useState<string | undefined>();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") {
      const cId = params.get("clientId");
      if (cId) setQuickAddClientId(cId);
      setQuickAddOpen(true);
      params.delete("new");
      params.delete("clientId");
      const next = params.toString();
      window.history.replaceState(null, "", next ? `?${next}` : window.location.pathname);
    }
  }, []);

  const filteredShoots = useMemo(() => {
    if (statusFilter === "ALL") return shoots;
    return shoots.filter((s) => s.status === statusFilter);
  }, [shoots, statusFilter]);

  const shootsByDay = useMemo(() => {
    const map = new Map<string, ShootListItem[]>();
    for (const s of filteredShoots) {
      const k = toDateInputValue(s.startTime);
      const existing = map.get(k);
      if (existing) existing.push(s);
      else map.set(k, [s]);
    }
    return map;
  }, [filteredShoots]);

  const monthDays = useMemo(
    () => buildMonthGrid(cursor.year, cursor.month),
    [cursor.year, cursor.month]
  );

  const monthLabel = new Intl.DateTimeFormat("uk-UA", {
    month: "long",
    year: "numeric",
  }).format(new Date(cursor.year, cursor.month, 1));

  const monthPrefix = `${cursor.year}-${String(cursor.month + 1).padStart(2, "0")}`;
  const monthShoots = useMemo(() => {
    return filteredShoots.filter((s) =>
      toDateInputValue(s.startTime).startsWith(monthPrefix)
    );
  }, [filteredShoots, monthPrefix]);

  const todayKey = toDateInputValue(now);

  function shiftMonth(delta: number) {
    const next = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-light tracking-[-0.02em] sm:text-3xl">
            {uk.shoots.title}
          </h1>
          <p className="text-sm text-muted-foreground">{uk.shoots.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CopyLinkButton
            path={calendarFeedPath}
            label="Google Calendar (.ics)"
          />
          <ExportCsvButton scope="shoots" label={uk.dashboard.exportShootsCsv} />
          <ShootFormDialog
            clients={clients}
            savedLocations={savedLocations}
            studioAddress={studioAddress}
            trigger={
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                <span>{uk.shoots.addShoot}</span>
              </Button>
            }
          />
          <ShootFormDialog
            clients={clients}
            savedLocations={savedLocations}
            studioAddress={studioAddress}
            defaultStartTime={quickAddStart}
            defaultClientId={quickAddClientId}
            controlledOpen={quickAddOpen}
            onControlledOpenChange={setQuickAddOpen}
          />
        </div>
      </div>

      <Tabs defaultValue="calendar" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList>
            <TabsTrigger value="calendar" className="gap-1.5">
              <CalendarDays className="h-4 w-4" />
              <span>{uk.shoots.calendarView}</span>
            </TabsTrigger>
            <TabsTrigger value="list" className="gap-1.5">
              <List className="h-4 w-4" />
              <span>{uk.shoots.listView}</span>
            </TabsTrigger>
          </TabsList>

          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as "ALL" | ShootStatus)}
          >
            <SelectTrigger className="w-full sm:w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{uk.shoots.allStatuses}</SelectItem>
              {(Object.keys(uk.shoots.statuses) as ShootStatus[]).map((s) => (
                <SelectItem key={s} value={s}>
                  {uk.shoots.statuses[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Calendar Tab */}
        <TabsContent value="calendar" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border bg-card px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold capitalize">{monthLabel}</h2>
              <Link
                href="/settings"
                className={cn(
                  "rounded-[4px] border px-2 py-0.5 text-[11px] font-medium transition-colors hover:border-[var(--brand-orange-text)]",
                  showPublicAvailability
                    ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                    : "border-border bg-secondary/40 text-muted-foreground"
                )}
                title="Налаштувати показ публічного календаря клієнтам"
              >
                {showPublicAvailability
                  ? "Публічний календар: УВІМК."
                  : "Публічний календар: ПРИХОВАНО"}
              </Link>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 gap-1 text-xs"
                onClick={() => setRangeOpen((v) => !v)}
              >
                <Lock className="h-3 w-3" />
                <span>Заглушки дат</span>
              </Button>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => shiftMonth(-1)}
                aria-label="Попередній місяць"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => {
                  setCursor({ year: now.getFullYear(), month: now.getMonth() });
                  setSelectedDayKey(todayKey);
                }}
              >
                Сьогодні
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => shiftMonth(1)}
                aria-label="Наступний місяць"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {rangeOpen ? (
            <form
              onSubmit={handleBlockRange}
              className="flex flex-wrap items-end gap-2 border bg-secondary/40 p-3 text-xs"
            >
              <div className="space-y-1">
                <span className="text-muted-foreground">З дати</span>
                <Input
                  type="date"
                  value={rangeFrom}
                  onChange={(e) => setRangeFrom(e.target.value)}
                  className="h-8 w-36 bg-background text-xs"
                />
              </div>
              <div className="space-y-1">
                <span className="text-muted-foreground">По дату</span>
                <Input
                  type="date"
                  value={rangeTo}
                  onChange={(e) => setRangeTo(e.target.value)}
                  className="h-8 w-36 bg-background text-xs"
                />
              </div>
              <div className="min-w-44 flex-1 space-y-1">
                <span className="text-muted-foreground">
                  Приватна примітка (клієнту НЕ видно)
                </span>
                <Input
                  value={rangeNote}
                  onChange={(e) => setRangeNote(e.target.value)}
                  placeholder="Відпустка / Монтаж / Заглушка"
                  className="h-8 bg-background text-xs"
                />
              </div>
              <Button
                type="submit"
                size="sm"
                disabled={isBlockPending}
                className="h-8 text-xs"
              >
                Закрити період
              </Button>
              <p className="w-full text-[11px] text-muted-foreground">
                Або натисніть замочок 🔒 на будь-якій клітинці календаря нижче, щоб позначити день «Зайнято» без створення фейкової зйомки.
              </p>
            </form>
          ) : null}

          <SunWeatherBadge
            dateOrIso={selectedDayKey}
            locationName={shootsByDay.get(selectedDayKey)?.[0]?.locationName}
            studioAddress={studioAddress}
          />

          {/* Desktop Monthly Grid */}
          <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
            <div className="grid grid-cols-7 border-b bg-muted/40">
              {WEEKDAYS_UK.map((day) => (
                <div
                  key={day}
                  className="py-2 text-center text-xs font-medium text-muted-foreground"
                >
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {monthDays.map((date) => {
                const key = dayKey(date);
                const inMonth = date.getMonth() === cursor.month;
                const isToday = key === todayKey;
                const dayShoots = shootsByDay.get(key) ?? [];
                const isBlocked = Object.prototype.hasOwnProperty.call(
                  blockedMap,
                  key
                );
                const blockNote = blockedMap[key];

                return (
                  <div
                    key={key}
                    className={cn(
                      "group min-h-28 border-b border-r p-1.5 last:border-r-0",
                      !inMonth && "bg-muted/25 text-muted-foreground",
                      isBlocked && "bg-muted/35"
                    )}
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setQuickAddStart(`${key}T10:00`);
                            setQuickAddOpen(true);
                          }}
                          title="Додати зйомку на цей день"
                          className="flex h-5 w-5 items-center justify-center text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground group-hover:opacity-100"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleBlockDay(key)}
                          title={
                            isBlocked
                              ? "Зняти заглушку «Зайнято» з цього дня"
                              : "Поставити заглушку «Зайнято / Недоступний» (без створення зйомки)"
                          }
                          className={cn(
                            "flex h-5 w-5 items-center justify-center transition-opacity hover:bg-muted",
                            isBlocked
                              ? "text-[#A84300] opacity-100 dark:text-[#FF7A1F]"
                              : "text-muted-foreground opacity-0 group-hover:opacity-100"
                          )}
                        >
                          {isBlocked ? (
                            <Lock className="h-3 w-3" />
                          ) : (
                            <LockOpen className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedDayKey(key)}
                        title="Показати погоду та золоту годину на цей день"
                        className={cn(
                          "flex h-6 w-6 items-center justify-center text-xs font-medium transition-colors",
                          isToday
                            ? "bg-primary text-primary-foreground"
                            : selectedDayKey === key
                              ? "rounded-[4px] border border-[var(--brand-orange-text)] bg-secondary text-foreground"
                              : "hover:bg-muted"
                        )}
                      >
                        {date.getDate()}
                      </button>
                    </div>
                    <div className="space-y-1">
                      {isBlocked ? (
                        <button
                          type="button"
                          onClick={() => handleToggleBlockDay(key)}
                          title="Натисніть, щоб зняти заглушку"
                          className="flex w-full items-center gap-1 truncate border border-dashed border-border bg-secondary/60 px-1.5 py-0.5 text-left text-[10px] text-muted-foreground hover:border-destructive hover:text-foreground"
                        >
                          <Lock className="h-2.5 w-2.5 shrink-0" />
                          <span className="truncate">
                            {blockNote || "Зайнято (заглушка)"}
                          </span>
                        </button>
                      ) : null}
                      {dayShoots.map((s) => (
                        <Link
                          key={s.id}
                          href={`/shoots/${s.id}`}
                          className={cn(
                            "flex items-center gap-1 truncate rounded px-1.5 py-0.5 text-[11px] font-medium transition-opacity hover:opacity-80",
                            s.status === "CANCELLED"
                              ? "bg-rose-100 text-rose-800 line-through dark:bg-rose-950/60 dark:text-rose-200"
                              : s.status === "DELIVERED"
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                                : "bg-sky-100 text-sky-900 dark:bg-sky-950/60 dark:text-sky-200"
                          )}
                          title={`${s.title} — ${s.clientName}`}
                        >
                          <span
                            className={cn(
                              "h-1.5 w-1.5 shrink-0 rounded-full",
                              s.isFullyPaid
                                ? "bg-emerald-500"
                                : s.isDepositPaid
                                  ? "bg-amber-500"
                                  : "bg-zinc-400"
                            )}
                            title={
                              s.isFullyPaid
                                ? "Оплачено повністю"
                                : s.isDepositPaid
                                  ? "Внесено завдаток"
                                  : "Без оплати"
                            }
                          />
                           <span className="min-w-0 flex-1 truncate">
                             {new Date(s.startTime).toLocaleTimeString("uk-UA", {
                               hour: "2-digit",
                               minute: "2-digit",
                             })}{" "}
                             {s.title}
                           </span>
                           {s.gearTotal ? (
                             <GearProgressRing
                               checked={s.gearChecked ?? 0}
                               total={s.gearTotal}
                               compact
                             />
                           ) : null}
                         </Link>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile Month Agenda */}
          <div className="space-y-3 md:hidden">
            {monthShoots.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                  У цьому місяці зйомок немає
                </CardContent>
              </Card>
            ) : (
              monthShoots.map((shoot) => (
                <Link key={shoot.id} href={`/shoots/${shoot.id}`}>
                  <Card className="transition-colors hover:bg-muted/50">
                    <CardContent className="space-y-2 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{shoot.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {shoot.clientName}
                          </p>
                        </div>
                        <ShootStatusBadge status={shoot.status} />
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <span>{formatDateTimeUk(shoot.startTime)}</span>
                          {shoot.gearTotal ? (
                            <GearProgressRing
                              checked={shoot.gearChecked ?? 0}
                              total={shoot.gearTotal}
                            />
                          ) : null}
                        </div>
                        <span className="font-semibold text-foreground">
                          {formatMoney(shoot.price, shoot.currency)}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))
            )}
          </div>
        </TabsContent>

        {/* List Tab */}
        <TabsContent value="list" className="space-y-3">
          {filteredShoots.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                {uk.shoots.noShoots}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredShoots.map((shoot) => {
                const netProfit = shoot.price - shoot.sameCurrencyExpenses;
                return (
                  <Link key={shoot.id} href={`/shoots/${shoot.id}`}>
                    <Card className="transition-colors hover:bg-muted/50">
                      <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">{shoot.title}</span>
                            <ShootStatusBadge status={shoot.status} />
                            {shoot.gearTotal ? (
                              <GearProgressRing
                                checked={shoot.gearChecked ?? 0}
                                total={shoot.gearTotal}
                              />
                            ) : null}
                            {shoot.deliveryDeadline &&
                            shoot.status !== "DELIVERED" &&
                            shoot.status !== "CANCELLED" &&
                            new Date(shoot.deliveryDeadline).getTime() <
                              now.getTime() ? (
                              <span className="bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                Прострочено здачу
                              </span>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                            <span>{shoot.clientName}</span>
                            <span>•</span>
                            <span>{formatDateTimeUk(shoot.startTime)}</span>
                            {shoot.deliveryDeadline ? (
                              <>
                                <span>•</span>
                                <span>
                                  Здача: {formatDateUk(shoot.deliveryDeadline)}
                                </span>
                              </>
                            ) : null}
                            {shoot.locationName ? (
                              <>
                                <span>•</span>
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="h-3 w-3" />
                                  {shoot.locationName}
                                </span>
                              </>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex items-center gap-4 text-sm sm:text-right">
                          <div>
                            <p className="text-xs text-muted-foreground">Ціна</p>
                            <p className="font-semibold">
                              {formatMoney(shoot.price, shoot.currency)}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">
                              Чистий прибуток
                            </p>
                            <p
                              className={cn(
                                "font-semibold",
                                netProfit >= 0
                                  ? "text-emerald-700 dark:text-emerald-400"
                                  : "text-rose-600 dark:text-rose-400"
                              )}
                            >
                              {formatMoney(netProfit, shoot.currency)}
                            </p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
