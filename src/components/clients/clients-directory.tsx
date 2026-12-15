"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { ClientType, Currency } from "@prisma/client";
import {
  Building2,
  Clock,
  Download,
  FileSpreadsheet,
  Globe,
  Plus,
  Search,
  Sheet,
  User,
} from "lucide-react";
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
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | ClientType>("ALL");
  const [tagFilter, setTagFilter] = useState<string>("ALL");
  const [onlyDormant, setOnlyDormant] = useState(false);
  const [sortBy, setSortBy] = useState<"recent" | "ltv" | "name">("recent");
  const [drawerClientId, setDrawerClientId] = useState<string | null>(null);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const c of clients) {
      for (const t of c.tags) set.add(t);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "uk"));
  }, [clients]);

  const sixMonthsAgo = useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 6);
    return d.getTime();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const result = clients.filter((c) => {
      if (typeFilter !== "ALL" && c.type !== typeFilter) return false;
      if (tagFilter !== "ALL" && !c.tags.includes(tagFilter)) return false;
      if (onlyDormant) {
        if (!c.lastShootDate) return c.shootsCount === 0;
        if (new Date(c.lastShootDate).getTime() > sixMonthsAgo) return false;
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
  }, [clients, query, typeFilter, tagFilter, onlyDormant, sortBy, sixMonthsAgo]);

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
            trigger={
              <Button size="sm" className="gap-1.5">
                <Plus className="h-4 w-4" />
                <span>{uk.clients.addClient}</span>
              </Button>
            }
          />
        </div>
      </div>

      {/* Filters */}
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
          <Button
            type="button"
            variant={onlyDormant ? "default" : "outline"}
            size="sm"
            onClick={() => setOnlyDormant((v) => !v)}
            className="h-9 gap-1.5 whitespace-nowrap"
          >
            <Clock className="h-3.5 w-3.5" />
            <span>Давно не знімалися</span>
          </Button>
        </div>

        {allTags.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTagFilter("ALL")}
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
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
                  "rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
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
                    <span className="text-muted-foreground">
                      {uk.clients.shootsCount}: {client.shootsCount}
                      {client.lastShootDate ? ` · ${formatDateUk(client.lastShootDate)}` : ""}
                    </span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      LTV: {formatLtvSummary(client.ltvByCurrency)}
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
                    <TableCell className="text-right font-medium">
                      {client.shootsCount}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-emerald-700 dark:text-emerald-400">
                      {formatLtvSummary(client.ltvByCurrency)}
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
