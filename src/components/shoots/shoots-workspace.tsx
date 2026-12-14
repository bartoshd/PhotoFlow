"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Currency, ShootStatus } from "@prisma/client";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  List,
  MapPin,
  Plus,
} from "lucide-react";
import type { SavedLocationDto } from "@/app/actions/shoots";
import type { SimpleClientOption } from "@/components/leads/lead-form-dialog";
import { CopyLinkButton } from "@/components/shared/copy-link-button";
import { ExportCsvButton } from "@/components/shared/export-csv-button";
import { ShootStatusBadge } from "@/components/shared/status-badge";
import { GearProgressRing } from "@/components/shoots/saved-locations-and-deadline";
import { ShootFormDialog } from "@/components/shoots/shoot-form-dialog";
import { SunWeatherBadge } from "@/components/shoots/sun-weather-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  calendarFeedPath,
}: {
  shoots: ShootListItem[];
  clients: SimpleClientOption[];
  savedLocations?: SavedLocationDto[];
  studioAddress?: string | null;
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
  const [statusFilter, setStatusFilter] = useState<"ALL" | ShootStatus>("ALL");
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddStart, setQuickAddStart] = useState<string | undefined>();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") {
      setQuickAddOpen(true);
      params.delete("new");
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
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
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
          <div className="flex items-center justify-between rounded-lg border bg-card px-4 py-2.5">
            <h2 className="text-base font-semibold capitalize">{monthLabel}</h2>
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

                return (
                  <div
                    key={key}
                    className={cn(
                      "group min-h-28 border-b border-r p-1.5 last:border-r-0",
                      !inMonth && "bg-muted/25 text-muted-foreground"
                    )}
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          setQuickAddStart(`${key}T10:00`);
                          setQuickAddOpen(true);
                        }}
                        title="Додати зйомку на цей день"
                        className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground group-hover:opacity-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedDayKey(key)}
                        title="Показати погоду та золоту годину на цей день"
                        className={cn(
                          "flex h-6 w-6 items-center justify-center text-xs font-medium transition-colors",
                          isToday
                            ? "bg-primary text-primary-foreground"
                            : selectedDayKey === key
                              ? "border border-[#FF6600] bg-[#FF6600]/15 text-foreground"
                              : "hover:bg-muted"
                        )}
                      >
                        {date.getDate()}
                      </button>
                    </div>
                    <div className="space-y-1">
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
