"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import type { Currency, LeadStatus } from "@prisma/client";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CalendarPlus,
  Clock,
  GripVertical,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  User,
} from "lucide-react";
import { updateLeadStatusAction } from "@/app/actions/leads";
import { ConvertToShootDialog } from "@/components/leads/convert-to-shoot-dialog";
import { LeadDrawer } from "@/components/leads/lead-drawer";
import {
  LeadFormDialog,
  LOST_REASON_PRESETS,
  type LeadItem,
  type SimpleClientOption,
} from "@/components/leads/lead-form-dialog";
import { QuickContactLinks } from "@/components/shared/crm-helpers";
import { CopyLinkButton } from "@/components/shared/copy-link-button";
import { LeadStatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { uk } from "@/lib/i18n/uk";
import { cn, formatDateUk, formatMoney } from "@/lib/utils";

const COLUMNS: { status: LeadStatus; accent: string }[] = [
  { status: "NEW", accent: "border-t-[#A84300] dark:border-t-[#FF7A1F]" },
  { status: "PRICE_SENT", accent: "border-t-stone-500" },
  { status: "SCHEDULING", accent: "border-t-amber-600" },
  { status: "AWAITING_DEPOSIT", accent: "border-t-[#FF6600]" },
  { status: "BOOKED", accent: "border-t-emerald-600" },
  { status: "COMPLETED", accent: "border-t-stone-400" },
  { status: "LOST", accent: "border-t-rose-600" },
];

const ACTIVE_STAGES = new Set<LeadStatus>([
  "NEW",
  "PRICE_SENT",
  "SCHEDULING",
  "AWAITING_DEPOSIT",
]);

function summarizeCurrencyTotals(items: LeadItem[]): string {
  const map = new Map<Currency, number>();
  for (const item of items) {
    if (item.estimatedPrice && item.estimatedPrice > 0) {
      map.set(item.currency, (map.get(item.currency) ?? 0) + item.estimatedPrice);
    }
  }
  const parts = Array.from(map.entries()).map(([cur, amt]) => formatMoney(amt, cur));
  return parts.join(" + ");
}

function daysSince(iso?: string): number {
  if (!iso) return 0;
  const diff = Date.now() - new Date(iso).getTime();
  return Math.max(0, Math.floor(diff / 86_400_000));
}

export function LeadsKanban({
  initialLeads,
  clients,
}: {
  initialLeads: LeadItem[];
  clients: SimpleClientOption[];
}) {
  const [leads, setLeads] = useState<LeadItem[]>(initialLeads);
  const [viewMode, setViewMode] = useState<"kanban" | "table">("kanban");
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<string>("ALL");
  const [onlyAttention, setOnlyAttention] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<LeadStatus | null>(null);
  const [mobileStage, setMobileStage] = useState<LeadStatus>("NEW");
  const [drawerLeadId, setDrawerLeadId] = useState<string | null>(null);
  const [quickNewOpen, setQuickNewOpen] = useState(false);
  const [quickNewClientId, setQuickNewClientId] = useState<string | undefined>();
  const [lostPromptLeadId, setLostPromptLeadId] = useState<string | null>(null);
  const [lostCustomReason, setLostCustomReason] = useState("");
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") {
      const cId = params.get("clientId");
      if (cId) setQuickNewClientId(cId);
      setQuickNewOpen(true);
      params.delete("new");
      params.delete("clientId");
      const next = params.toString();
      window.history.replaceState(null, "", next ? `?${next}` : window.location.pathname);
    }
  }, []);

  const pipelineMetrics = useMemo(() => {
    const activeLeads = leads.filter((l) => ACTIVE_STAGES.has(l.status));
    const wonLeads = leads.filter(
      (l) => l.status === "BOOKED" || l.status === "COMPLETED"
    );
    const decidedOrActive = leads.length;
    const conversionPct =
      decidedOrActive > 0
        ? Math.round((wonLeads.length / decidedOrActive) * 100)
        : 0;

    const sourceCounts = new Map<string, number>();
    for (const l of leads) {
      const key = l.source?.trim() || "Без джерела";
      sourceCounts.set(key, (sourceCounts.get(key) ?? 0) + 1);
    }
    const topSources = Array.from(sourceCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    const lostReasons = new Map<string, number>();
    for (const l of leads) {
      if (l.status === "LOST" && l.lostReason?.trim()) {
        const r = l.lostReason.trim();
        lostReasons.set(r, (lostReasons.get(r) ?? 0) + 1);
      }
    }
    const topLostReasons = Array.from(lostReasons.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    return {
      activeCount: activeLeads.length,
      wonCount: wonLeads.length,
      conversionPct,
      activeValue: summarizeCurrencyTotals(activeLeads),
      topSources,
      topLostReasons,
    };
  }, [leads]);

  const [prevInitial, setPrevInitial] = useState(initialLeads);
  if (initialLeads !== prevInitial) {
    setPrevInitial(initialLeads);
    setLeads(initialLeads);
  }

  const endOfTodayMs = useMemo(() => {
    const d = new Date();
    d.setHours(23, 59, 59, 999);
    return d.getTime();
  }, []);

  const sources = useMemo(() => {
    const set = new Set<string>();
    for (const l of leads) {
      if (l.source?.trim()) set.add(l.source.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "uk"));
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (sourceFilter !== "ALL" && (l.source || "").trim() !== sourceFilter) {
        return false;
      }
      if (onlyAttention) {
        const isActive = ACTIVE_STAGES.has(l.status);
        const dueNext =
          Boolean(l.nextActionAt) &&
          new Date(l.nextActionAt!).getTime() <= endOfTodayMs;
        const stale = isActive && daysSince(l.stageChangedAt) >= 4;
        if (!dueNext && !stale) return false;
      }
      if (!q) return true;
      return [l.title, l.clientName, l.source, l.notes, l.nextActionNote]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(q));
    });
  }, [leads, search, sourceFilter, onlyAttention, endOfTodayMs]);

  const drawerLead = useMemo(
    () => leads.find((l) => l.id === drawerLeadId) ?? null,
    [leads, drawerLeadId]
  );

  function moveLead(
    leadId: string,
    newStatus: LeadStatus,
    lostReason?: string | null,
    skipLostPrompt = false
  ) {
    const existing = leads.find((l) => l.id === leadId);
    if (!existing || (existing.status === newStatus && lostReason === undefined)) {
      return;
    }

    if (newStatus === "LOST" && !lostReason && !skipLostPrompt) {
      setLostCustomReason("");
      setLostPromptLeadId(leadId);
      return;
    }

    const nextLostReason = newStatus === "LOST" ? (lostReason ?? existing.lostReason ?? null) : null;

    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId
          ? {
              ...l,
              status: newStatus,
              stageChangedAt: new Date().toISOString(),
              lostReason: nextLostReason,
            }
          : l
      )
    );

    startTransition(async () => {
      const res = await updateLeadStatusAction(leadId, newStatus, nextLostReason);
      if (!res.ok) {
        setLeads((prev) =>
          prev.map((l) =>
            l.id === leadId
              ? {
                  ...l,
                  status: existing.status,
                  stageChangedAt: existing.stageChangedAt,
                  lostReason: existing.lostReason,
                }
              : l
          )
        );
      }
    });
  }

  function renderLeadCard(lead: LeadItem) {
    const stageDays = daysSince(lead.stageChangedAt);
    const isStale = ACTIVE_STAGES.has(lead.status) && stageDays >= 4;
    const isNextDue =
      Boolean(lead.nextActionAt) &&
      ACTIVE_STAGES.has(lead.status) &&
      new Date(lead.nextActionAt!).getTime() <= endOfTodayMs;

    return (
      <Card
        key={lead.id}
        draggable
        onClick={() => setDrawerLeadId(lead.id)}
        onDragStart={(e) => {
          setDraggedId(lead.id);
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", lead.id);
        }}
        onDragEnd={() => {
          setDraggedId(null);
          setDragOverCol(null);
        }}
        className={cn(
          "group cursor-pointer transition-shadow hover:shadow-md",
          draggedId === lead.id && "opacity-50",
          isNextDue && "border-amber-400/70 dark:border-amber-600/70"
        )}
      >
        <CardContent className="space-y-2.5 p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-start gap-1.5">
              <GripVertical className="mt-0.5 hidden h-4 w-4 shrink-0 text-muted-foreground/50 md:block" />
              <div className="min-w-0">
                <p className="font-medium leading-snug">{lead.title}</p>
                {lead.clientName ? (
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                    <User className="h-3 w-3 shrink-0" />
                    <span className="truncate">{lead.clientName}</span>
                  </p>
                ) : null}
              </div>
            </div>
            <div onClick={(e) => e.stopPropagation()}>
              <LeadFormDialog
                lead={lead}
                clients={clients}
                trigger={
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0"
                    aria-label={uk.common.edit}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                }
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {lead.estimatedPrice !== null ? (
              <Badge variant="secondary" className="font-semibold">
                {formatMoney(lead.estimatedPrice, lead.currency)}
              </Badge>
            ) : null}
            {lead.desiredDate ? (
              <Badge variant="outline" className="gap-1 font-normal">
                <Calendar className="h-3 w-3" />
                {formatDateUk(lead.desiredDate)}
              </Badge>
            ) : null}
            {lead.clientLanguage ? (
              <Badge variant="outline" className="text-[10px] font-normal">
                {lead.clientLanguage}
              </Badge>
            ) : null}
            {lead.source ? (
              <Badge variant="outline" className="font-normal text-muted-foreground">
                {lead.source}
              </Badge>
            ) : null}
            {lead.status === "LOST" && lead.lostReason ? (
              <Badge
                variant="outline"
                className="border-rose-700/25 bg-rose-50/60 text-[10px] text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-200"
              >
                {lead.lostReason}
              </Badge>
            ) : null}
            {isStale ? (
              <Badge
                variant="outline"
                className="gap-1 border-amber-300 bg-amber-50 text-[10px] text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
              >
                <AlertTriangle className="h-2.5 w-2.5" />
                {stageDays} дн. без руху
              </Badge>
            ) : ACTIVE_STAGES.has(lead.status) && stageDays >= 1 ? (
              <span className="t-num text-[10px] text-muted-foreground">
                {stageDays}д
              </span>
            ) : null}
          </div>

          {lead.nextActionAt ? (
            <div
              className={cn(
                "flex items-center gap-1.5 rounded px-2 py-1 text-[11px]",
                isNextDue
                  ? "bg-amber-100/80 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200"
                  : "bg-muted/60 text-muted-foreground"
              )}
            >
              <Clock className="h-3 w-3 shrink-0" />
              <span className="truncate">
                Контакт {formatDateUk(lead.nextActionAt)}
                {lead.nextActionNote ? `: ${lead.nextActionNote}` : ""}
              </span>
            </div>
          ) : null}

          <QuickContactLinks
            phone={lead.clientPhone}
            whatsapp={lead.clientWhatsapp}
            telegram={lead.clientTelegram}
            instagram={lead.clientInstagram}
            facebook={lead.clientFacebook}
            compact
          />

          <div className="pt-1" onClick={(e) => e.stopPropagation()}>
            <Select
              value={lead.status}
              onValueChange={(v) => moveLead(lead.id, v as LeadStatus)}
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {COLUMNS.map((c) => (
                  <SelectItem key={c.status} value={c.status} className="text-xs">
                    {uk.leads.statuses[c.status]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div onClick={(e) => e.stopPropagation()}>
            {lead.shootId ? (
              <Button
                asChild
                variant="secondary"
                size="sm"
                className="h-8 w-full justify-between text-xs text-emerald-700 dark:text-emerald-400"
              >
                <Link href={`/shoots/${lead.shootId}`}>
                  <span>Зйомку створено</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            ) : (
              <ConvertToShootDialog
                lead={lead}
                clients={clients}
                trigger={
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 w-full gap-1.5 text-xs"
                  >
                    <CalendarPlus className="h-3.5 w-3.5 text-emerald-600" />
                    <span>{uk.leads.convertToShoot}</span>
                  </Button>
                }
              />
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-light tracking-[-0.02em] sm:text-3xl">
            {uk.leads.title}
          </h1>
          <p className="text-sm text-muted-foreground">{uk.leads.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border bg-card px-2 py-1 text-xs">
            <span className="text-muted-foreground">Бріф:</span>
            <CopyLinkButton path="/s/brief?lang=uk" label="UA" />
            <CopyLinkButton path="/s/brief?lang=de" label="DE" />
            <CopyLinkButton path="/s/brief?lang=en" label="EN" />
          </div>
          <div className="flex rounded-lg border bg-muted/50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("kanban")}
              className={cn(
                "flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                viewMode === "kanban"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Канбан</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={cn(
                "flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                viewMode === "table"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <List className="h-3.5 w-3.5" />
              <span>Таблиця</span>
            </button>
          </div>

          <LeadFormDialog
            clients={clients}
            trigger={
              <Button size="sm" className="gap-1.5">
                <Plus className="h-4 w-4" />
                <span>{uk.leads.addLead}</span>
              </Button>
            }
          />
          <LeadFormDialog
            clients={clients}
            defaultClientId={quickNewClientId}
            controlledOpen={quickNewOpen}
            onControlledOpenChange={setQuickNewOpen}
          />
        </div>
      </div>

      {/* Pipeline Conversion & Sources Summary */}
      {leads.length > 0 ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card>
              <CardContent className="flex items-center justify-between p-3.5">
                <div>
                  <p className="text-xs text-muted-foreground">В роботі / Конверсія</p>
                  <p className="t-num mt-0.5 text-lg font-medium">
                    {pipelineMetrics.activeCount}{" "}
                    <span className="font-sans text-xs font-normal text-muted-foreground">
                      активних · {pipelineMetrics.conversionPct}% у бронь
                    </span>
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-3.5">
                <p className="text-xs text-muted-foreground">Потенціал активної воронки</p>
                <p className="t-num mt-0.5 truncate text-lg font-medium">
                  {pipelineMetrics.activeValue || "0 €"}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-3.5">
                <p className="mb-1.5 text-xs text-muted-foreground">Топ джерела лідів</p>
                <div className="flex flex-wrap gap-1.5">
                  {pipelineMetrics.topSources.map(([src, count]) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() =>
                        setSourceFilter((prev) =>
                          prev === src || src === "Без джерела" ? "ALL" : src
                        )
                      }
                      className={cn(
                        "rounded-[4px] border px-2 py-0.5 text-[11px] transition-colors",
                        sourceFilter === src
                          ? "border-primary bg-primary text-primary-foreground"
                          : "bg-muted/40 hover:bg-muted"
                      )}
                    >
                      {src}: {count}
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {pipelineMetrics.topLostReasons.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 rounded-[6px] border bg-card px-3.5 py-2 text-xs">
              <span className="font-medium text-muted-foreground">
                Причини втрачених лідів:
              </span>
              {pipelineMetrics.topLostReasons.map(([reason, count]) => (
                <Badge key={reason} variant="outline" className="gap-1 font-normal">
                  <span>{reason}</span>
                  <span className="t-num font-semibold">{count}</span>
                </Badge>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Filters Bar */}
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Пошук ліда, клієнта, нотаток..."
            className="pl-9"
          />
        </div>
        <Select value={sourceFilter} onValueChange={setSourceFilter}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="Усі джерела" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Усі джерела</SelectItem>
            {sources.map((src) => (
              <SelectItem key={src} value={src}>
                {src}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          type="button"
          size="sm"
          variant={onlyAttention ? "default" : "outline"}
          onClick={() => setOnlyAttention((v) => !v)}
          className="h-9 gap-1.5 whitespace-nowrap"
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          <span>Потребують уваги</span>
        </Button>
      </div>

      {viewMode === "table" ? (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Запит</TableHead>
                <TableHead>Клієнт / Контакти</TableHead>
                <TableHead>Етап</TableHead>
                <TableHead>Наступний крок</TableHead>
                <TableHead className="text-right">Бюджет</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLeads.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                    {uk.leads.emptyColumn}
                  </TableCell>
                </TableRow>
              ) : (
                filteredLeads.map((lead) => (
                  <TableRow
                    key={lead.id}
                    className="cursor-pointer"
                    onClick={() => setDrawerLeadId(lead.id)}
                  >
                    <TableCell>
                      <p className="font-medium">{lead.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {[lead.source, lead.desiredDate ? formatDateUk(lead.desiredDate) : null]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </p>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm">{lead.clientName || "—"}</p>
                      <div className="mt-1">
                        <QuickContactLinks
                          phone={lead.clientPhone}
                          whatsapp={lead.clientWhatsapp}
                          telegram={lead.clientTelegram}
                          instagram={lead.clientInstagram}
                          facebook={lead.clientFacebook}
                          compact
                        />
                      </div>
                    </TableCell>
                    <TableCell>
                      <LeadStatusBadge status={lead.status} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {lead.nextActionAt ? formatDateUk(lead.nextActionAt) : "—"}
                      {lead.nextActionNote ? (
                        <p className="truncate max-w-44">{lead.nextActionNote}</p>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {lead.estimatedPrice !== null
                        ? formatMoney(lead.estimatedPrice, lead.currency)
                        : "—"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>
      ) : (
        <>
          {/* Mobile Stage Tabs */}
          <div className="space-y-4 md:hidden">
            <div className="flex gap-2 overflow-x-auto pb-2">
              {COLUMNS.map((col) => {
                const count = filteredLeads.filter((l) => l.status === col.status).length;
                const active = mobileStage === col.status;
                return (
                  <button
                    key={col.status}
                    type="button"
                    onClick={() => setMobileStage(col.status)}
                    className={cn(
                      "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-card text-foreground hover:bg-muted"
                    )}
                  >
                    <span>{uk.leads.statuses[col.status]}</span>
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[10px]",
                        active ? "bg-background/20" : "bg-muted text-muted-foreground"
                      )}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3">
              {filteredLeads.filter((l) => l.status === mobileStage).length === 0 ? (
                <Card>
                  <CardContent className="py-10 text-center text-sm text-muted-foreground">
                    {uk.leads.emptyColumn}
                  </CardContent>
                </Card>
              ) : (
                filteredLeads.filter((l) => l.status === mobileStage).map(renderLeadCard)
              )}
            </div>
          </div>

          {/* Desktop Horizontal Kanban */}
          <div className="hidden md:flex md:gap-4 md:overflow-x-auto md:pb-4">
            {COLUMNS.map((col) => {
              const colLeads = filteredLeads.filter((l) => l.status === col.status);
              const totalText = summarizeCurrencyTotals(colLeads);
              const isOver = dragOverCol === col.status;
              return (
                <div
                  key={col.status}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragOverCol !== col.status) setDragOverCol(col.status);
                  }}
                  onDragLeave={() => {
                    if (dragOverCol === col.status) setDragOverCol(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id = e.dataTransfer.getData("text/plain") || draggedId;
                    setDragOverCol(null);
                    setDraggedId(null);
                    if (id) moveLead(id, col.status);
                  }}
                  className={cn(
                    "flex w-72 shrink-0 flex-col rounded-xl border border-t-4 bg-muted/50 p-2.5 transition-colors",
                    col.accent,
                    isOver && "bg-muted ring-2 ring-ring"
                  )}
                >
                  <div className="mb-2.5 space-y-0.5 px-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">
                        {uk.leads.statuses[col.status]}
                      </span>
                      <Badge variant="secondary" className="text-xs">
                        {colLeads.length}
                      </Badge>
                    </div>
                    {totalText ? (
                      <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        {totalText}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-1 flex-col gap-2.5">
                    {colLeads.length === 0 ? (
                      <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed py-8 text-xs text-muted-foreground">
                        {uk.leads.emptyColumn}
                      </div>
                    ) : (
                      colLeads.map(renderLeadCard)
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <LeadDrawer
        lead={drawerLead}
        clients={clients}
        open={Boolean(drawerLead)}
        onClose={() => setDrawerLeadId(null)}
        onStatusChange={(leadId, nextStatus, reason) =>
          moveLead(leadId, nextStatus, reason, true)
        }
        onNextActionSaved={(leadId, nextAt, nextNote) =>
          setLeads((prev) =>
            prev.map((l) =>
              l.id === leadId
                ? { ...l, nextActionAt: nextAt, nextActionNote: nextNote }
                : l
            )
          )
        }
      />

      <Dialog
        open={Boolean(lostPromptLeadId)}
        onOpenChange={(next) => {
          if (!next) setLostPromptLeadId(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Чому лід не перейшов у бронь?</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {LOST_REASON_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    if (!lostPromptLeadId) return;
                    const id = lostPromptLeadId;
                    setLostPromptLeadId(null);
                    moveLead(id, "LOST", preset, true);
                  }}
                  className="rounded-[4px] border border-border bg-card px-2.5 py-1 text-xs font-medium transition-colors hover:border-rose-500 hover:bg-rose-50/60 dark:hover:bg-rose-950/30"
                >
                  {preset}
                </button>
              ))}
            </div>
            <Input
              value={lostCustomReason}
              onChange={(e) => setLostCustomReason(e.target.value)}
              placeholder="Або вкажіть свою причину..."
              className="h-9 text-sm"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                if (!lostPromptLeadId) return;
                const id = lostPromptLeadId;
                setLostPromptLeadId(null);
                moveLead(id, "LOST", null, true);
              }}
            >
              Пропустити
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                if (!lostPromptLeadId) return;
                const id = lostPromptLeadId;
                setLostPromptLeadId(null);
                moveLead(id, "LOST", lostCustomReason.trim() || null, true);
              }}
            >
              Перенести у «Втрачено»
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
