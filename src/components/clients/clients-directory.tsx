"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { ClientType, Currency } from "@prisma/client";
import {
  Building2,
  Download,
  FileSpreadsheet,
  Mail,
  Phone,
  Plus,
  Search,
  User,
} from "lucide-react";
import { ClientFormDialog } from "@/components/clients/client-form-dialog";
import { ClientImportDialog } from "@/components/clients/client-import-dialog";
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
import { formatMoney } from "@/lib/utils";

export interface ClientListItem {
  id: string;
  type: ClientType;
  name: string;
  companyName: string | null;
  billingAddress: string | null;
  email: string | null;
  phone: string | null;
  telegram: string | null;
  instagram: string | null;
  notes: string | null;
  shootsCount: number;
  ltvByCurrency: Partial<Record<Currency, number>>;
}

function formatLtvSummary(ltvByCurrency: Partial<Record<Currency, number>>) {
  const entries = (Object.entries(ltvByCurrency) as [Currency, number][]).filter(
    ([, amount]) => amount > 0
  );
  if (entries.length === 0) return "0 €";
  return entries.map(([cur, amt]) => formatMoney(amt, cur)).join(" + ");
}

export function ClientsDirectory({ clients }: { clients: ClientListItem[] }) {
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | ClientType>("ALL");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clients.filter((c) => {
      if (typeFilter !== "ALL" && c.type !== typeFilter) return false;
      if (!q) return true;
      return [c.name, c.companyName, c.email, c.phone, c.telegram, c.instagram]
        .filter(Boolean)
        .some((field) => field!.toLowerCase().includes(q));
    });
  }, [clients, query, typeFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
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
          <ClientImportDialog
            trigger={
              <Button variant="outline" size="sm" className="gap-1.5">
                <FileSpreadsheet className="h-4 w-4" />
                <span>{uk.clientsExcel.importXlsx}</span>
              </Button>
            }
          />
          <ClientFormDialog
            trigger={
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                <span>{uk.clients.addClient}</span>
              </Button>
            }
          />
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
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
          <SelectTrigger className="w-full sm:w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{uk.clients.allTypes}</SelectItem>
            <SelectItem value="INDIVIDUAL">{uk.clients.types.INDIVIDUAL}</SelectItem>
            <SelectItem value="COMPANY">{uk.clients.types.COMPANY}</SelectItem>
          </SelectContent>
        </Select>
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
              <Link key={client.id} href={`/clients/${client.id}`}>
                <Card className="transition-colors hover:bg-zinc-50">
                  <CardContent className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{client.name}</p>
                        {client.companyName ? (
                          <p className="truncate text-xs text-muted-foreground">
                            {client.companyName}
                          </p>
                        ) : null}
                      </div>
                      <Badge variant="secondary" className="shrink-0 text-xs">
                        {client.type === "COMPANY" ? "B2B" : "B2C"}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      {client.phone ? (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {client.phone}
                        </span>
                      ) : null}
                      {client.email ? (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3 w-3" />
                          {client.email}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center justify-between border-t pt-2 text-xs">
                      <span className="text-muted-foreground">
                        {uk.clients.shootsCount}: {client.shootsCount}
                      </span>
                      <span className="font-semibold text-emerald-700">
                        LTV: {formatLtvSummary(client.ltvByCurrency)}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>

          {/* Desktop Table */}
          <Card className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{uk.clients.fields.name}</TableHead>
                  <TableHead>{uk.clients.fields.type}</TableHead>
                  <TableHead>Контакти</TableHead>
                  <TableHead className="text-right">{uk.clients.shootsCount}</TableHead>
                  <TableHead className="text-right">LTV</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((client) => (
                  <TableRow key={client.id}>
                    <TableCell>
                      <Link
                        href={`/clients/${client.id}`}
                        className="font-medium hover:underline"
                      >
                        {client.name}
                      </Link>
                      {client.companyName ? (
                        <p className="text-xs text-muted-foreground">
                          {client.companyName}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="gap-1 font-normal">
                        {client.type === "COMPANY" ? (
                          <Building2 className="h-3 w-3" />
                        ) : (
                          <User className="h-3 w-3" />
                        )}
                        {client.type === "COMPANY" ? "B2B" : "B2C"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      <div className="space-y-0.5">
                        {client.phone ? <p>{client.phone}</p> : null}
                        {client.email ? <p>{client.email}</p> : null}
                        {client.telegram ? <p>TG: {client.telegram}</p> : null}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {client.shootsCount}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-emerald-700">
                      {formatLtvSummary(client.ltvByCurrency)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </>
      )}
    </div>
  );
}
