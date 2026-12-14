"use client";

import Link from "next/link";
import { CalendarPlus, Clock, FileCheck2, Globe, Pencil } from "lucide-react";
import { ConvertToShootDialog } from "@/components/leads/convert-to-shoot-dialog";
import {
  LeadFormDialog,
  type LeadItem,
  type SimpleClientOption,
} from "@/components/leads/lead-form-dialog";
import {
  ActivityTimeline,
  ClientAvatar,
  MessageTemplatesCard,
  QuickContactLinks,
  SlideDrawer,
} from "@/components/shared/crm-helpers";
import { LeadStatusBadge } from "@/components/shared/status-badge";
import { SunWeatherBadge } from "@/components/shoots/sun-weather-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateUk, formatMoney } from "@/lib/utils";

export function LeadDrawer({
  lead,
  clients,
  open,
  onClose,
}: {
  lead: LeadItem | null;
  clients: SimpleClientOption[];
  open: boolean;
  onClose: () => void;
}) {
  if (!lead) return null;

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

        <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/40 p-3 text-xs">
          <div>
            <p className="text-muted-foreground">Бажана дата зйомки</p>
            <p className="mt-0.5 font-medium">
              {lead.desiredDate ? formatDateUk(lead.desiredDate) : "—"}
            </p>
            {lead.desiredDate ? (
              <SunWeatherBadge
                dateOrIso={lead.desiredDate}
                locationName={lead.brief?.location}
                compact
                className="mt-1"
              />
            ) : null}
          </div>
          <div>
            <p className="text-muted-foreground">Наступний контакт</p>
            <p className="mt-0.5 flex items-center gap-1 font-medium">
              <Clock className="h-3 w-3 text-muted-foreground" />
              {lead.nextActionAt ? formatDateUk(lead.nextActionAt) : "Не задано"}
            </p>
            {lead.nextActionNote ? (
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {lead.nextActionNote}
              </p>
            ) : null}
          </div>
        </div>

        {lead.brief ? (
          <div className="space-y-2 rounded-lg border border-sky-200 bg-sky-50/60 p-3 text-xs dark:border-sky-800/60 dark:bg-sky-950/30">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-sky-900 dark:text-sky-200">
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
              <p className="whitespace-pre-wrap break-all text-sky-700 dark:text-sky-300">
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
