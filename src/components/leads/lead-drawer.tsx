"use client";

import { useState } from "react";
import Link from "next/link";
import type { LeadStatus } from "@prisma/client";
import { CalendarPlus, FileCheck2, Globe, Pencil } from "lucide-react";
import { quickSetLeadNextAction } from "@/app/actions/leads";
import { ConvertToShootDialog } from "@/components/leads/convert-to-shoot-dialog";
import {
  LeadFormDialog,
  LOST_REASON_PRESETS,
  type LeadItem,
  type SimpleClientOption,
} from "@/components/leads/lead-form-dialog";
import {
  ActivityTimeline,
  ClientAvatar,
  MessageTemplatesCard,
  QuickContactLinks,
  QuickFollowUpBar,
  SlideDrawer,
} from "@/components/shared/crm-helpers";
import { LeadStatusBadge } from "@/components/shared/status-badge";
import { SunWeatherBadge } from "@/components/shoots/sun-weather-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { uk } from "@/lib/i18n/uk";
import { cn, formatDateUk, formatMoney } from "@/lib/utils";

const STAGE_ORDER: LeadStatus[] = [
  "NEW",
  "PRICE_SENT",
  "SCHEDULING",
  "AWAITING_DEPOSIT",
  "BOOKED",
  "COMPLETED",
  "LOST",
];

export function LeadDrawer({
  lead,
  clients,
  open,
  onClose,
  onStatusChange,
  onNextActionSaved,
}: {
  lead: LeadItem | null;
  clients: SimpleClientOption[];
  open: boolean;
  onClose: () => void;
  onStatusChange?: (
    leadId: string,
    status: LeadStatus,
    lostReason?: string | null
  ) => void;
  onNextActionSaved?: (
    leadId: string,
    nextActionAt: string | null,
    nextActionNote: string | null
  ) => void;
}) {
  const [pickingLostReason, setPickingLostReason] = useState(false);

  if (!lead) return null;

  const currentLead = lead;

  return (
    <SlideDrawer
      open={open}
      onClose={onClose}
      title={lead.title}
      subtitle={lead.clientName || "Лід без прив’язаного клієнта"}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {lead.clientName ? (
              <ClientAvatar name={lead.clientName} avatarUrl={lead.clientAvatarUrl} size="sm" />
            ) : null}
            <LeadStatusBadge status={lead.status} />
            {lead.clientLanguage ? (
              <Badge variant="outline" className="gap-1 text-xs">
                <Globe className="h-3 w-3" />
                {lead.clientLanguage}
              </Badge>
            ) : null}
            {lead.source ? <Badge variant="outline">{lead.source}</Badge> : null}
            {lead.estimatedPrice !== null ? (
              <Badge variant="secondary">
                {formatMoney(lead.estimatedPrice, lead.currency)}
              </Badge>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" asChild>
              <Link href={`/offers?leadId=${lead.id}`}>
                <FileCheck2 className="h-3.5 w-3.5" />
                <span>Пропозиція</span>
              </Link>
            </Button>
            <LeadFormDialog
              lead={lead}
              clients={clients}
              trigger={
                <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs">
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Редагувати</span>
                </Button>
              }
            />
            {lead.shootId ? (
              <Button size="sm" variant="secondary" className="h-8 text-xs" asChild>
                <Link href={`/shoots/${lead.shootId}`}>До зйомки →</Link>
              </Button>
            ) : (
              <ConvertToShootDialog
                lead={lead}
                clients={clients}
                trigger={
                  <Button size="sm" className="h-8 gap-1 text-xs">
                    <CalendarPlus className="h-3.5 w-3.5" />
                    <span>У зйомку</span>
                  </Button>
                }
              />
            )}
          </div>
        </div>

        <QuickContactLinks
          phone={lead.clientPhone}
          whatsapp={lead.clientWhatsapp}
          telegram={lead.clientTelegram}
          instagram={lead.clientInstagram}
          facebook={lead.clientFacebook}
          email={lead.clientEmail}
        />

        {/* Quick Stage Switcher (mobile-friendly 1-tap pipeline control) */}
        {onStatusChange ? (
          <div className="space-y-2 rounded-[6px] border bg-muted/30 p-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Швидка зміна етапу
            </p>
            <div className="flex flex-wrap gap-1.5">
              {STAGE_ORDER.map((st) => {
                const active = currentLead.status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      if (st === "LOST" && !active) {
                        setPickingLostReason((v) => !v);
                        return;
                      }
                      setPickingLostReason(false);
                      onStatusChange(currentLead.id, st, null);
                    }}
                    className={cn(
                      "rounded-[4px] border px-2 py-1 text-[11px] font-medium transition-colors",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {uk.leads.statuses[st]}
                  </button>
                );
              })}
            </div>
            {pickingLostReason ? (
              <div className="space-y-1.5 border-t pt-2">
                <p className="text-[11px] text-muted-foreground">
                  Причина втрати (опціонально):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {LOST_REASON_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setPickingLostReason(false);
                        onStatusChange(currentLead.id, "LOST", preset);
                      }}
                      className="rounded-[4px] border border-rose-700/30 bg-rose-50/60 px-2 py-0.5 text-[11px] text-rose-900 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-200"
                    >
                      {preset}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setPickingLostReason(false);
                      onStatusChange(currentLead.id, "LOST", null);
                    }}
                    className="rounded-[4px] border border-border bg-background px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    Без причини
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="rounded-[6px] border bg-muted/40 p-3 text-xs">
          <p className="text-muted-foreground">Бажана дата зйомки</p>
          <p className="t-num mt-0.5 font-medium">
            {lead.desiredDate ? formatDateUk(lead.desiredDate) : "—"}
          </p>
          {lead.desiredDate ? (
            <SunWeatherBadge
              dateOrIso={lead.desiredDate}
              locationName={lead.brief?.location}
              compact
              className="mt-1.5"
            />
          ) : null}
          {lead.status === "LOST" && lead.lostReason ? (
            <p className="mt-2 text-rose-700 dark:text-rose-300">
              Причина втрати: <strong>{lead.lostReason}</strong>
            </p>
          ) : null}
        </div>

        <QuickFollowUpBar
          title="Наступний крок по ліду"
          initialDate={lead.nextActionAt}
          initialNote={lead.nextActionNote}
          onSave={async (dateYmd, note) => {
            const res = await quickSetLeadNextAction({
              leadId: currentLead.id,
              nextActionAt: dateYmd,
              nextActionNote: note,
            });
            if (res.ok && res.data && onNextActionSaved) {
              onNextActionSaved(
                currentLead.id,
                res.data.nextActionAt,
                res.data.nextActionNote
              );
            }
            return res;
          }}
        />

        {lead.brief ? (
          <div className="space-y-2 rounded-[6px] border border-border bg-secondary/55 p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-foreground">
                Онлайн-бріф клієнта ({lead.brief.language.toUpperCase()})
              </p>
              {lead.brief.shootType ? (
                <Badge variant="outline" className="text-[10px]">
                  {lead.brief.shootType}
                </Badge>
              ) : null}
            </div>
            {lead.brief.location || lead.brief.budget ? (
              <p className="text-muted-foreground">
                {lead.brief.location ? `Локація: ${lead.brief.location}` : ""}
                {lead.brief.location && lead.brief.budget ? " · " : ""}
                {lead.brief.budget ? `Бюджет: ${lead.brief.budget}` : ""}
              </p>
            ) : null}
            {lead.brief.moodNotes ? (
              <p className="whitespace-pre-wrap text-foreground">
                {lead.brief.moodNotes}
              </p>
            ) : null}
            {lead.brief.facebook ? (
              <p className="text-muted-foreground">
                Facebook: {lead.brief.facebook}
              </p>
            ) : null}
            {lead.brief.referencesText ? (
              <p className="whitespace-pre-wrap break-all text-[var(--brand-orange-text)]">
                Референси: {lead.brief.referencesText}
              </p>
            ) : null}
          </div>
        ) : null}

        {lead.notes ? (
          <div className="rounded-lg border bg-muted/30 p-3 text-xs">
            <p className="mb-1 font-medium text-muted-foreground">Нотатки по заявці</p>
            <p className="whitespace-pre-wrap">{lead.notes}</p>
          </div>
        ) : null}

        <MessageTemplatesCard
          clientName={lead.clientName || lead.title}
          clientLanguage={lead.brief?.language || lead.clientLanguage}
          telegram={lead.clientTelegram}
          whatsapp={lead.clientWhatsapp}
          instagram={lead.clientInstagram}
          email={lead.clientEmail}
          phone={lead.clientPhone}
          shootTitle={lead.title}
          shootDateLabel={
            lead.desiredDate ? formatDateUk(lead.desiredDate) : null
          }
          clientId={lead.clientId ?? undefined}
          leadId={lead.id}
        />

        <ActivityTimeline
          items={lead.activities ?? []}
          clientId={lead.clientId ?? undefined}
          leadId={lead.id}
        />
      </div>
    </SlideDrawer>
  );
}
