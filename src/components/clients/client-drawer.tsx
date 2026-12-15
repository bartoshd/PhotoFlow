"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import type { Currency } from "@prisma/client";
import {
  ArrowUpRight,
  Building2,
  Calendar,
  CalendarPlus,
  FileCheck2,
  Globe,
  KanbanSquare,
  Pencil,
  RefreshCw,
  ShieldCheck,
  User,
} from "lucide-react";
import {
  quickSetClientFollowUpAction,
  refreshClientAvatarAction,
  toggleClientPortfolioConsentAction,
} from "@/app/actions/clients";
import { ClientFormDialog } from "@/components/clients/client-form-dialog";
import { DeleteClientButton } from "@/components/clients/delete-client-button";
import {
  MergeClientDialog,
  type SimpleMergeClientOption,
} from "@/components/clients/merge-client-dialog";
import {
  ActivityTimeline,
  ClientAvatar,
  MessageTemplatesCard,
  QuickContactLinks,
  QuickFollowUpBar,
  SlideDrawer,
  type ActivityFeedItem,
} from "@/components/shared/crm-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { uk } from "@/lib/i18n/uk";
import { cn, formatDateUk, formatMoney } from "@/lib/utils";

export interface ClientDrawerItem {
  id: string;
  type: "INDIVIDUAL" | "COMPANY";
  name: string;
  companyName: string | null;
  billingAddress: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  telegram: string | null;
  instagram: string | null;
  facebook: string | null;
  avatarUrl: string | null;
  language: string | null;
  birthDate?: string | null;
  followUpAt?: string | null;
  followUpNote?: string | null;
  portfolioConsent?: boolean;
  portfolioConsentAt?: string | null;
  tags: string[];
  notes: string | null;
  shootsCount: number;
  lastShootDate: string | null;
  ltvByCurrency: Partial<Record<Currency, number>>;
  openBalanceByCurrency?: Partial<Record<Currency, number>>;
  latestShootTitle?: string | null;
  latestShootDateLabel?: string | null;
  latestShootDepositLabel?: string | null;
  latestShootPortalPath?: string | null;
  latestShootGalleryPath?: string | null;
  activities: ActivityFeedItem[];
}

function formatLtvSummary(ltvByCurrency: Partial<Record<Currency, number>>) {
  const entries = (Object.entries(ltvByCurrency) as [Currency, number][]).filter(
    ([, amount]) => amount > 0
  );
  if (entries.length === 0) return "0 €";
  return entries.map(([cur, amt]) => formatMoney(amt, cur)).join(" + ");
}

export function ClientDrawer({
  client,
  allClients = [],
  open,
  onClose,
}: {
  client: ClientDrawerItem | null;
  allClients?: SimpleMergeClientOption[];
  open: boolean;
  onClose: () => void;
}) {
  const [avatarNotice, setAvatarNotice] = useState<string | null>(null);
  const [consentOverride, setConsentOverride] = useState<{
    id: string;
    value: boolean;
  } | null>(null);
  const [isRefreshing, startTransition] = useTransition();

  if (!client) return null;

  const currentClientId = client.id;
  const hasConsent =
    consentOverride?.id === client.id
      ? consentOverride.value
      : Boolean(client.portfolioConsent);
  const openBalanceText = client.openBalanceByCurrency
    ? formatLtvSummary(client.openBalanceByCurrency)
    : "0 €";
  const hasOpenBalance = Boolean(
    client.openBalanceByCurrency &&
      Object.values(client.openBalanceByCurrency).some((v) => (v ?? 0) > 0)
  );

  function handleRefreshAvatar() {
    setAvatarNotice(null);
    startTransition(async () => {
      const res = await refreshClientAvatarAction(currentClientId);
      if (!res.ok) {
        setAvatarNotice(res.error);
      } else {
        setAvatarNotice("Аватар оновлено.");
      }
    });
  }

  return (
    <SlideDrawer
      open={open}
      onClose={onClose}
      title={client.name}
      subtitle={client.companyName || uk.clients.types[client.type]}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ClientAvatar name={client.name} avatarUrl={client.avatarUrl} size="lg" />
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="secondary" className="gap-1">
                {client.type === "COMPANY" ? (
                  <Building2 className="h-3 w-3" />
                ) : (
                  <User className="h-3 w-3" />
                )}
                {uk.clients.types[client.type]}
              </Badge>
              {client.language ? (
                <Badge variant="outline" className="gap-1 text-[11px]">
                  <Globe className="h-3 w-3" />
                  {client.language}
                </Badge>
              ) : null}
              {client.tags.map((tag) => (
                <Badge key={tag} variant="outline" className="text-[11px]">
                  #{tag}
                </Badge>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {client.instagram || client.facebook ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={isRefreshing}
                onClick={handleRefreshAvatar}
                className="h-8 gap-1 text-xs"
                title="Спробувати підтягнути фото профілю з Instagram або Facebook"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
                <span>Фото з IG/FB</span>
              </Button>
            ) : null}
            <ClientFormDialog
              client={client}
              trigger={
                <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs">
                  <Pencil className="h-3.5 w-3.5" />
                  <span>{uk.common.edit}</span>
                </Button>
              }
            />
            <Button size="sm" variant="outline" className="h-8 gap-1 text-xs" asChild>
              <Link href={`/clients/${client.id}`}>
                <span>Профіль</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
            {allClients.length > 1 ? (
              <MergeClientDialog
                sourceClient={{
                  id: client.id,
                  name: client.name,
                  companyName: client.companyName,
                  shootsCount: client.shootsCount,
                }}
                otherClients={allClients}
                onMerged={() => onClose()}
              />
            ) : null}
            <DeleteClientButton
              clientId={client.id}
              compact
              onDeleted={onClose}
            />
          </div>
        </div>

        {avatarNotice ? (
          <p className="text-xs text-muted-foreground">{avatarNotice}</p>
        ) : null}

        <QuickContactLinks
          phone={client.phone}
          whatsapp={client.whatsapp}
          telegram={client.telegram}
          instagram={client.instagram}
          facebook={client.facebook}
          email={client.email}
        />

        {/* Zero-Friction Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="default" className="h-8 gap-1.5 text-xs" asChild>
            <Link href={`/shoots?new=1&clientId=${client.id}`}>
              <CalendarPlus className="h-3.5 w-3.5" />
              <span>+ Зйомка</span>
            </Link>
          </Button>
          <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" asChild>
            <Link href={`/leads?new=1&clientId=${client.id}`}>
              <KanbanSquare className="h-3.5 w-3.5" />
              <span>+ Лід</span>
            </Link>
          </Button>
          <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" asChild>
            <Link href={`/offers?clientId=${client.id}`}>
              <FileCheck2 className="h-3.5 w-3.5" />
              <span>+ Пропозиція</span>
            </Link>
          </Button>
          <button
            type="button"
            disabled={isRefreshing}
            onClick={() => {
              const next = !hasConsent;
              setConsentOverride({ id: client.id, value: next });
              startTransition(async () => {
                const res = await toggleClientPortfolioConsentAction(
                  currentClientId,
                  next
                );
                if (!res.ok) {
                  setConsentOverride({ id: client.id, value: !next });
                }
              });
            }}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-[4px] border px-2.5 text-xs font-medium transition-colors",
              hasConsent
                ? "border-emerald-700/30 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200"
                : "border-border bg-background text-muted-foreground hover:text-foreground"
            )}
            title="Перемкнути згоду клієнта (DSGVO / KUG §22) на публікацію в портфоліо"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{hasConsent ? "DSGVO: згода є" : "DSGVO: без згоди"}</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-[6px] border bg-muted/40 p-3 text-xs">
          <div>
            <p className="text-muted-foreground">LTV</p>
            <p className="t-num mt-0.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
              {formatLtvSummary(client.ltvByCurrency)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Відкритий баланс</p>
            <p
              className={cn(
                "t-num mt-0.5 text-sm font-semibold",
                hasOpenBalance
                  ? "text-[var(--brand-orange-text)]"
                  : "text-muted-foreground"
              )}
            >
              {openBalanceText}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Зйомок / Остання</p>
            <p className="t-num mt-0.5 flex items-center gap-1 font-medium">
              <span>{client.shootsCount}</span>
              <span>·</span>
              <Calendar className="h-3 w-3 text-muted-foreground" />
              <span>
                {client.lastShootDate ? formatDateUk(client.lastShootDate) : "—"}
              </span>
            </p>
          </div>
        </div>

        <QuickFollowUpBar
          initialDate={client.followUpAt}
          initialNote={client.followUpNote}
          onSave={(dateYmd, note) =>
            quickSetClientFollowUpAction({
              clientId: currentClientId,
              followUpAt: dateYmd,
              followUpNote: note,
            })
          }
        />

        {client.notes ? (
          <div className="rounded-[6px] border bg-muted/30 p-3 text-xs">
            <p className="mb-1 font-medium text-muted-foreground">Нотатки</p>
            <p className="whitespace-pre-wrap">{client.notes}</p>
          </div>
        ) : null}

        <MessageTemplatesCard
          clientName={client.name}
          clientLanguage={client.language}
          telegram={client.telegram}
          whatsapp={client.whatsapp}
          instagram={client.instagram}
          email={client.email}
          phone={client.phone}
          clientId={client.id}
          shootTitle={client.latestShootTitle}
          shootDateLabel={client.latestShootDateLabel}
          depositLabel={client.latestShootDepositLabel}
          portalPath={client.latestShootPortalPath}
          galleryPath={client.latestShootGalleryPath}
        />

        <ActivityTimeline items={client.activities} clientId={client.id} />
      </div>
    </SlideDrawer>
  );
}
