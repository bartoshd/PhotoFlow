"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import type { Currency } from "@prisma/client";
import {
  ArrowUpRight,
  Building2,
  Calendar,
  Globe,
  Pencil,
  RefreshCw,
  User,
} from "lucide-react";
import { refreshClientAvatarAction } from "@/app/actions/clients";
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
  SlideDrawer,
  type ActivityFeedItem,
} from "@/components/shared/crm-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { uk } from "@/lib/i18n/uk";
import { formatDateUk, formatMoney } from "@/lib/utils";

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
  tags: string[];
  notes: string | null;
  shootsCount: number;
  lastShootDate: string | null;
  ltvByCurrency: Partial<Record<Currency, number>>;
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
  const [isRefreshing, startTransition] = useTransition();

  if (!client) return null;

  const currentClientId = client.id;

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

        <div className="grid grid-cols-3 gap-2 rounded-lg border bg-muted/40 p-3 text-xs">
          <div>
            <p className="text-muted-foreground">LTV</p>
            <p className="mt-0.5 text-sm font-bold text-emerald-700 dark:text-emerald-400">
              {formatLtvSummary(client.ltvByCurrency)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Зйомок</p>
            <p className="mt-0.5 text-sm font-semibold">{client.shootsCount}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Остання зйомка</p>
            <p className="mt-0.5 flex items-center gap-1 font-medium">
              <Calendar className="h-3 w-3 text-muted-foreground" />
              {client.lastShootDate ? formatDateUk(client.lastShootDate) : "—"}
            </p>
          </div>
        </div>

        {client.notes ? (
          <div className="rounded-lg border bg-muted/30 p-3 text-xs">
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
        />

        <ActivityTimeline items={client.activities} clientId={client.id} />
      </div>
    </SlideDrawer>
  );
}
