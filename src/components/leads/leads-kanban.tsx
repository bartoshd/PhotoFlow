"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import type { LeadStatus } from "@prisma/client";
import {
  ArrowRight,
  Calendar,
  CalendarPlus,
  GripVertical,
  Pencil,
  Plus,
  User,
} from "lucide-react";
import { updateLeadStatusAction } from "@/app/actions/leads";
import { ConvertToShootDialog } from "@/components/leads/convert-to-shoot-dialog";
import {
  LeadFormDialog,
  type LeadItem,
  type SimpleClientOption,
} from "@/components/leads/lead-form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { uk } from "@/lib/i18n/uk";
import { cn, formatDateUk, formatMoney } from "@/lib/utils";

const COLUMNS: { status: LeadStatus; accent: string }[] = [
  { status: "NEW", accent: "border-t-sky-500" },
  { status: "PRICE_SENT", accent: "border-t-indigo-500" },
  { status: "SCHEDULING", accent: "border-t-amber-500" },
  { status: "AWAITING_DEPOSIT", accent: "border-t-orange-500" },
  { status: "BOOKED", accent: "border-t-emerald-500" },
  { status: "COMPLETED", accent: "border-t-zinc-400" },
  { status: "LOST", accent: "border-t-rose-500" },
];

export function LeadsKanban({
  initialLeads,
  clients,
}: {
  initialLeads: LeadItem[];
  clients: SimpleClientOption[];
}) {
  const [leads, setLeads] = useState<LeadItem[]>(initialLeads);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<LeadStatus | null>(null);
  const [mobileStage, setMobileStage] = useState<LeadStatus>("NEW");
  const [, startTransition] = useTransition();

  // Sync if server re-renders new props
  const [prevInitial, setPrevInitial] = useState(initialLeads);
  if (initialLeads !== prevInitial) {
    setPrevInitial(initialLeads);
    setLeads(initialLeads);
  }

  function moveLead(leadId: string, newStatus: LeadStatus) {
    const existing = leads.find((l) => l.id === leadId);
    if (!existing || existing.status === newStatus) return;

    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, status: newStatus } : l))
    );

    startTransition(async () => {
      const res = await updateLeadStatusAction(leadId, newStatus);
      if (!res.ok) {
        setLeads((prev) =>
          prev.map((l) =>
            l.id === leadId ? { ...l, status: existing.status } : l
          )
        );
      }
    });
  }

  function renderLeadCard(lead: LeadItem) {
    return (
      <Card
        key={lead.id}
        draggable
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
          "group cursor-grab active:cursor-grabbing transition-shadow hover:shadow-md",
          draggedId === lead.id && "opacity-50"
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
            {lead.source ? (
              <Badge variant="outline" className="font-normal text-muted-foreground">
                {lead.source}
              </Badge>
            ) : null}
          </div>

          {/* Quick Status Selector (always accessible, critical for mobile touch) */}
          <div className="pt-1">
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

          {/* Convert to Shoot / Link to Shoot */}
          {lead.shootId ? (
            <Button
              asChild
              variant="secondary"
              size="sm"
              className="h-8 w-full justify-between text-xs text-emerald-700"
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
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {uk.leads.title}
          </h1>
          <p className="text-sm text-muted-foreground">{uk.leads.subtitle}</p>
        </div>
        <LeadFormDialog
          clients={clients}
          trigger={
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              <span>{uk.leads.addLead}</span>
            </Button>
          }
        />
      </div>

      {/* Mobile Stage Tabs */}
      <div className="md:hidden space-y-4">
        <div className="flex gap-2 overflow-x-auto pb-2">
          {COLUMNS.map((col) => {
            const count = leads.filter((l) => l.status === col.status).length;
            const active = mobileStage === col.status;
            return (
              <button
                key={col.status}
                type="button"
                onClick={() => setMobileStage(col.status)}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : "bg-card text-zinc-700 hover:bg-zinc-100"
                )}
              >
                <span>{uk.leads.statuses[col.status]}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px]",
                    active ? "bg-white/20 text-white" : "bg-zinc-100 text-zinc-600"
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="space-y-3">
          {leads.filter((l) => l.status === mobileStage).length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                {uk.leads.emptyColumn}
              </CardContent>
            </Card>
          ) : (
            leads.filter((l) => l.status === mobileStage).map(renderLeadCard)
          )}
        </div>
      </div>

      {/* Desktop Horizontal Kanban */}
      <div className="hidden md:flex md:gap-4 md:overflow-x-auto md:pb-4">
        {COLUMNS.map((col) => {
          const colLeads = leads.filter((l) => l.status === col.status);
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
                "flex w-72 shrink-0 flex-col rounded-xl border border-t-4 bg-zinc-100/70 p-2.5 transition-colors",
                col.accent,
                isOver && "bg-zinc-200/70 ring-2 ring-zinc-400"
              )}
            >
              <div className="mb-2.5 flex items-center justify-between px-1">
                <span className="text-sm font-semibold">
                  {uk.leads.statuses[col.status]}
                </span>
                <Badge variant="secondary" className="text-xs">
                  {colLeads.length}
                </Badge>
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
    </div>
  );
}
