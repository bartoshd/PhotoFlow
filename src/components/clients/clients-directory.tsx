"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ClientType, Currency } from "@prisma/client";
import {
  AlertTriangle,
  Building2,
  Cake,
  CalendarHeart,
  Clock,
  Download,
  FileSpreadsheet,
  GitMerge,
  Globe,
  Plus,
  Repeat,
  Search,
  Sheet,
  ShieldCheck,
  User,
} from "lucide-react";
import { mergeClientsAction } from "@/app/actions/clients";
import { ClientDrawer } from "@/components/clients/client-drawer";
import { ClientFormDialog } from "@/components/clients/client-form-dialog";
import { ClientImportDialog } from "@/components/clients/client-import-dialog";
import { GoogleSheetsDialog } from "@/components/clients/google-sheets-dialog";
import {
  ClientAvatar,
  QuickContactLinks,
  type ActivityFeedItem,
} from "@/components/shared/crm-helpers";
import { Badge } from "@/components/ui/badge";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { findPotentialClientDuplicates } from "@/lib/client-dedup";
import { uk } from "@/lib/i18n/uk";
import { cn, formatDateUk, formatMoney } from "@/lib/utils";

export interface ClientListItem {
  id: string;
  type: ClientType;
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
  birthDate: string | null;
  followUpAt: string | null;
  followUpNote: string | null;
  portfolioConsent: boolean;
  portfolioConsentAt: string | null;
  tags: string[];
  notes: string | null;
  shootsCount: number;
  lastShootDate: string | null;
  ltvByCurrency: Partial<Record<Currency, number>>;
  openBalanceByCurrency: Partial<Record<Currency, number>>;
  latestShootTitle: string | null;
  latestShootDateLabel: string | null;
  latestShootDepositLabel: string | null;
  latestShootPortalPath: string | null;
  latestShootGalleryPath: string | null;
  activities: ActivityFeedItem[];
}

type SegmentFilter = "ALL" | "REPEAT" | "DORMANT" | "ANNIVERSARY" | "BIRTHDAY_MONTH";

function formatLtvSummary(ltvByCurrency: Partial<Record<Currency, number>>) {
  const entries = (Object.entries(ltvByCurrency) as [Currency, number][]).filter(
    ([, amount]) => amount > 0
  );
  if (entries.length === 0) return "0 €";
  return entries.map(([cur, amt]) => formatMoney(amt, cur)).join(" + ");
}

function totalLtvScore(ltvByCurrency: Partial<Record<Currency, number>>): number {
  return (ltvByCurrency.EUR ?? 0) + (ltvByCurrency.USD ?? 0) * 0.92 + (ltvByCurrency.UAH ?? 0) / 45;
}

export function ClientsDirectory({
  clients,
  openNewDialog = false,
}: {
  clients: ClientListItem[];
  openNewDialog?: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | ClientType>("ALL");
  const [tagFilter, setTagFilter] = useState<string>("ALL");
  const [segmentFilter, setSegmentFilter] = useState<SegmentFilter>("ALL");
  const [sortBy, setSortBy] = useState<"recent" | "ltv" | "name">("recent");
  const [drawerClientId, setDrawerClientId] = useState<string | null>(null);
  const [showDuplicates, setShowDuplicates] = useState(false);
  const [mergeError, setMergeError] = useState<string | null>(null);
  const [isMerging, startMergeTransition] = useTransition();

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const c of clients) {
      for (const t of c.tags) set.add(t);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "uk"));
  }, [clients]);

  const { sixMonthsAgo, nowMs, currentMonth } = useMemo(() => {
    const d = new Date();
    const sixM = new Date(d.getTime());
    sixM.setMonth(sixM.getMonth() - 6);
    return {
      sixMonthsAgo: sixM.getTime(),
      nowMs: d.getTime(),
      currentMonth: d.getMonth(),
    };
  }, []);

  const duplicatePairs = useMemo(
    () => findPotentialClientDuplicates(clients),
    [clients]
  );

  function isAnniversaryClient(c: ClientListItem): boolean {
    if (!c.lastShootDate) return false;
    const diffDays = (nowMs - new Date(c.lastShootDate).getTime()) / 86_400_000;
    return diffDays >= 320 && diffDays <= 400;
  }

  function isDormantClient(c: ClientListItem): boolean {
    if (!c.lastShootDate) return c.shootsCount === 0;
    return new Date(c.lastShootDate).getTime() <= sixMonthsAgo;
  }

  function isBirthdayMonth(c: ClientListItem): boolean {
    if (!c.birthDate) return false;
    return new Date(c.birthDate).getUTCMonth() === currentMonth;
  }

  function handleQuickMerge(sourceId: string, targetId: string, label: string) {
    if (
      !window.confirm(
        `Обʼєднати «${label}» в основний профіль? Усі зйомки, ліди й нотатки буде збережено.`
      )
    ) {
      return;
    }
    setMergeError(null);
    startMergeTransition(async () => {
      const res = await mergeClientsAction({
        sourceClientId: sourceId,
        targetClientId: targetId,
      });
      if (!res.ok) {
        setMergeError(res.error);
        return;
      }
      router.refresh();
    });
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const result = clients.filter((c) => {
      if (typeFilter !== "ALL" && c.type !== typeFilter) return false;
      if (tagFilter !== "ALL" && !c.tags.includes(tagFilter)) return false;
      if (segmentFilter === "REPEAT" && c.shootsCount < 2) return false;
      if (segmentFilter === "DORMANT") {
        if (!c.lastShootDate) {
          if (c.shootsCount !== 0) return false;
        } else if (new Date(c.lastShootDate).getTime() > sixMonthsAgo) {
          return false;
        }
      }
      if (segmentFilter === "ANNIVERSARY") {
        if (!c.lastShootDate) return false;
        const diffDays =
          (nowMs - new Date(c.lastShootDate).getTime()) / 86_400_000;
        if (diffDays < 320 || diffDays > 400) return false;
      }
      if (segmentFilter === "BIRTHDAY_MONTH") {
        if (!c.birthDate || new Date(c.birthDate).getUTCMonth() !== currentMonth) {
          return false;
        }
      }
      if (!q) return true;
      return [
        c.name,
        c.companyName,
        c.email,
        c.phone,
        c.whatsapp,
        c.telegram,
        c.instagram,
        c.facebook,
        c.language,
        c.tags.join(" "),
      ]
        .filter(Boolean)
        .some((field) => field!.toLowerCase().includes(q));
    });

    if (sortBy === "ltv") {
      return [...result].sort(
        (a, b) => totalLtvScore(b.ltvByCurrency) - totalLtvScore(a.ltvByCurrency)
      );
    }
    if (sortBy === "name") {
      return [...result].sort((a, b) => a.name.localeCompare(b.name, "uk"));
    }
    return result;
  }, [
    clients,
    query,
    typeFilter,
    tagFilter,
    segmentFilter,
    sortBy,
    sixMonthsAgo,
    nowMs,
    currentMonth,
  ]);

  const drawerClient = useMemo(
    () => clients.find((c) => c.id === drawerClientId) ?? null,
    [clients, drawerClientId]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-light tracking-[-0.02em] sm:text-3xl">
            {uk.clients.title}
          </h1>
          <p className="text-sm text-muted-foreground">{uk.clients.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <a href="/api/export/clients" download>
              <Download className="h-4 w-4" />
              <span>{uk.clientsExcel.exportXlsx}</span>
            </a>
          </Button>
          <GoogleSheetsDialog
            trigger={
              <Button variant="outline" size="sm" className="gap-1.5">
                <Sheet className="h-4 w-4 text-emerald-600" />
                <span>Google Таблиці (2-Way)</span>
              </Button>
            }
          />
          <ClientImportDialog
            trigger={
              <Button variant="outline" size="sm" className="gap-1.5">
                <FileSpreadsheet className="h-4 w-4" />
                <span>Імпорт бази</span>
              </Button>
            }
          />
          <ClientFormDialog
            defaultOpen={openNewDialog}
            existingClients={clients}
            trigger={
              <Button size="sm" className="gap-1.5">
                <Plus className="h-4 w-4" />
                <span>{uk.clients.addClient}</span>
              </Button>
            }
          />
        </div>
      </div>

      {/* Proactive Duplicate Detector */}
      {duplicatePairs.length > 0 ? (
        <div className="rounded-[6px] border border-[var(--brand-orange-text)]/35 bg-secondary/50 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-medium text-foreground">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--brand-orange-text)]" />
              <span>
                Знайдено потенційні дублі клієнтів ({duplicatePairs.length})
              </span>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 text-xs"
              onClick={() => setShowDuplicates((v) => !v)}
            >
              {showDuplicates ? "Сховати" : "Переглянути і злити"}
            </Button>
          </div>
          {mergeError ? (
            <p className="mt-2 text-xs text-destructive">{mergeError}</p>
          ) : null}
          {showDuplicates ? (
            <div className="mt-3 space-y-2 border-t pt-2.5">
              {duplicatePairs.slice(0, 8).map((pair) => (
                <div
                  key={`${pair.primary.id}-${pair.secondary.id}`}
                  className="flex flex-col gap-2 rounded-[4px] border bg-card p-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/clients/${pair.primary.id}`}
                        className="font-semibold hover:underline"
                      >
                        {pair.primary.name}
                      </Link>
                      <span className="text-muted-foreground">←</span>
                      <Link
                        href={`/clients/${pair.secondary.id}`}
                        className="font-medium text-muted-foreground hover:underline"
                      >
                        {pair.secondary.name}
                      </Link>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {pair.reasons.map((r) => (
                        <Badge key={r} variant="outline" className="text-[10px]">
                          {r}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isMerging}
                    onClick={() =>
                      handleQuickMerge(
                        pair.secondary.id,
                        pair.primary.id,
                        pair.secondary.name
                      )
                    }
                    className="h-7 shrink-0 gap-1.5 text-xs"
                  >
                    <GitMerge className="h-3.5 w-3.5 text-[var(--brand-orange-text)]" />
                    <span>Обʼєднати в {pair.primary.name}</span>
                  </Button>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Filters & Retention Segments */}
      <div className="space-y-2.5">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={uk.clients.searchPlaceholder}
              className="pl-9"
            />
          </div>
          <Select
            value={typeFilter}
            onValueChange={(v) => setTypeFilter(v as "ALL" | ClientType)}
          >
            <SelectTrigger className="w-full sm:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{uk.clients.allTypes}</SelectItem>
              <SelectItem value="INDIVIDUAL">{uk.clients.types.INDIVIDUAL}</SelectItem>
              <SelectItem value="COMPANY">{uk.clients.types.COMPANY}</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={sortBy}
            onValueChange={(v) => setSortBy(v as "recent" | "ltv" | "name")}
          >
            <SelectTrigger className="w-full sm:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">Спочатку нові</SelectItem>
              <SelectItem value="ltv">Найвищий LTV</SelectItem>
              <SelectItem value="name">За алфавітом</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Retention Segment Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "ALL" as const, label: `Усі (${clients.length})`, icon: null },
            {
              id: "REPEAT" as const,
              label: `Постійні 2+ (${clients.filter((c) => c.shootsCount >= 2).length})`,
              icon: Repeat,
            },
            {
              id: "DORMANT" as const,
              label: `Давно не знімалися (${clients.filter(isDormantClient).length})`,
              icon: Clock,
            },
            {
              id: "ANNIVERSARY" as const,
              label: `Річниця ~1 рік (${clients.filter(isAnniversaryClient).length})`,
              icon: CalendarHeart,
            },
            {
              id: "BIRTHDAY_MONTH" as const,
              label: `ДН цього місяця (${clients.filter(isBirthdayMonth).length})`,
              icon: Cake,
            },
          ].map((seg) => {
            const Icon = seg.icon;
            const active = segmentFilter === seg.id;
            return (
              <button
                key={seg.id}
                type="button"
                onClick={() => setSegmentFilter(seg.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1 text-xs font-medium transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                {Icon ? <Icon className="h-3 w-3" /> : null}
                <span>{seg.label}</span>
              </button>
            );
          })}
        </div>

        {allTags.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTagFilter("ALL")}
              className={cn(
                "rounded-[4px] border px-2.5 py-0.5 text-xs font-medium transition-colors",
                tagFilter === "ALL"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground hover:text-foreground"
              )}
            >
              Усі теги ({clients.length})
            </button>
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setTagFilter(tagFilter === tag ? "ALL" : tag)}
                className={cn(
                  "rounded-[4px] border px-2.5 py-0.5 text-xs font-medium transition-colors",
                  tagFilter === tag
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                #{tag}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            {uk.clients.noClients}
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filtered.map((client) => (
              <Card
                key={client.id}
                className="cursor-pointer transition-colors hover:bg-muted/40"
                onClick={() => setDrawerClientId(client.id)}
              >
                <CardContent className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ClientAvatar name={client.name} avatarUrl={client.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{client.name}</p>
                        {client.companyName ? (
                          <p className="truncate text-xs text-muted-foreground">
                            {client.companyName}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {client.language ? (
                        <Badge variant="outline" className="text-[10px]">
                          {client.language}
                        </Badge>
                      ) : null}
                      <Badge variant="secondary" className="text-xs">
                        {client.type === "COMPANY" ? "B2B" : "B2C"}
                      </Badge>
                    </div>
                  </div>

                  {client.tags.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {client.tags.map((tag) => (
                        <Badge key={tag} variant="outline" className="text-[10px]">
                          #{tag}
                        </Badge>
                      ))}
                    </div>
                  ) : null}

                  <QuickContactLinks
                    phone={client.phone}
                    whatsapp={client.whatsapp}
                    telegram={client.telegram}
                    instagram={client.instagram}
                    facebook={client.facebook}
                    compact
                  />

                  <div className="flex items-center justify-between border-t pt-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
                      <span className="t-num">
                        {uk.clients.shootsCount}: {client.shootsCount}
                        {client.lastShootDate ? ` · ${formatDateUk(client.lastShootDate)}` : ""}
                      </span>
                      {client.shootsCount >= 2 ? (
                        <Badge variant="outline" className="text-[10px]">
                          Постійний
                        </Badge>
                      ) : null}
                      {isAnniversaryClient(client) ? (
                        <Badge
                          variant="outline"
                          className="border-[var(--brand-orange-text)]/40 text-[10px] text-[var(--brand-orange-text)]"
                        >
                          Річниця
                        </Badge>
                      ) : null}
                    </div>
                    <span className="t-num font-semibold text-emerald-700 dark:text-emerald-400">
                      {formatLtvSummary(client.ltvByCurrency)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Desktop Table */}
          <Card className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{uk.clients.fields.name}</TableHead>
                  <TableHead>Теги та тип</TableHead>
                  <TableHead>Швидкі контакти</TableHead>
                  <TableHead className="text-right">{uk.clients.shootsCount}</TableHead>
                  <TableHead className="text-right">LTV</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((client) => (
                  <TableRow
                    key={client.id}
                    className="cursor-pointer"
                    onClick={() => setDrawerClientId(client.id)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <ClientAvatar name={client.name} avatarUrl={client.avatarUrl} size="sm" />
                        <div>
                          <Link
                            href={`/clients/${client.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="font-medium hover:underline"
                          >
                            {client.name}
                          </Link>
                          {client.companyName ? (
                            <p className="text-xs text-muted-foreground">
                              {client.companyName}
                            </p>
                          ) : null}
                          {client.lastShootDate ? (
                            <p className="text-[11px] text-muted-foreground">
                              Остання зйомка: {formatDateUk(client.lastShootDate)}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge variant="outline" className="gap-1 font-normal">
                          {client.type === "COMPANY" ? (
                            <Building2 className="h-3 w-3" />
                          ) : (
                            <User className="h-3 w-3" />
                          )}
                          {client.type === "COMPANY" ? "B2B" : "B2C"}
                        </Badge>
                        {client.language ? (
                          <Badge variant="outline" className="gap-1 text-[10px]">
                            <Globe className="h-2.5 w-2.5" />
                            {client.language}
                          </Badge>
                        ) : null}
                        {client.tags.slice(0, 3).map((tag) => (
                          <Badge key={tag} variant="secondary" className="text-[10px]">
                            #{tag}
                          </Badge>
                        ))}
                        {client.shootsCount >= 2 ? (
                          <Badge variant="outline" className="text-[10px]">
                            Постійний
                          </Badge>
                        ) : null}
                        {isAnniversaryClient(client) ? (
                          <Badge
                            variant="outline"
                            className="border-[var(--brand-orange-text)]/40 text-[10px] text-[var(--brand-orange-text)]"
                          >
                            Річниця
                          </Badge>
                        ) : null}
                        {client.portfolioConsent ? (
                          <Badge
                            variant="outline"
                            className="gap-0.5 border-emerald-700/25 text-[10px] text-emerald-800 dark:text-emerald-300"
                            title="Є згода на портфоліо (DSGVO)"
                          >
                            <ShieldCheck className="h-2.5 w-2.5" />
                            DSGVO
                          </Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <QuickContactLinks
                        phone={client.phone}
                        whatsapp={client.whatsapp}
                        telegram={client.telegram}
                        instagram={client.instagram}
                        facebook={client.facebook}
                        email={client.email}
                        compact
                      />
                    </TableCell>
                    <TableCell className="t-num text-right font-medium">
                      {client.shootsCount}
                    </TableCell>
                    <TableCell className="t-num text-right font-semibold text-emerald-700 dark:text-emerald-400">
                      <div>{formatLtvSummary(client.ltvByCurrency)}</div>
                      {Object.values(client.openBalanceByCurrency).some(
                        (v) => (v ?? 0) > 0
                      ) ? (
                        <p className="text-[11px] font-normal text-[var(--brand-orange-text)]">
                          Борг: {formatLtvSummary(client.openBalanceByCurrency)}
                        </p>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </>
      )}

      <ClientDrawer
        client={drawerClient}
        allClients={clients.map((c) => ({
          id: c.id,
          name: c.name,
          companyName: c.companyName,
        }))}
        open={Boolean(drawerClient)}
        onClose={() => setDrawerClientId(null)}
      />
    </div>
  );
}
