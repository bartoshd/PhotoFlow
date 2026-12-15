"use client";

import { useMemo, useState } from "react";
import { Pencil, Plus, Search } from "lucide-react";
import {
  ContractorFormDialog,
  type ContractorItem,
} from "@/components/contractors/contractor-form-dialog";
import { ClientAvatar, QuickContactLinks } from "@/components/shared/crm-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { uk } from "@/lib/i18n/uk";

export function ContractorsDirectory({
  contractors,
}: {
  contractors: ContractorItem[];
}) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return contractors;
    return contractors.filter((c) =>
      [c.name, c.role, c.phone, c.telegram, c.instagram, c.facebook]
        .filter(Boolean)
        .some((f) => f!.toLowerCase().includes(q))
    );
  }, [contractors, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-light tracking-[-0.02em] sm:text-3xl">
            {uk.contractors.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {uk.contractors.subtitle}
          </p>
        </div>

        <ContractorFormDialog
          trigger={
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              <span>{uk.contractors.addContractor}</span>
            </Button>
          }
        />
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={uk.contractors.searchPlaceholder}
          className="pl-9"
        />
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            {uk.contractors.noContractors}
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filtered.map((contractor) => (
              <Card key={contractor.id}>
                <CardContent className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <ClientAvatar
                        name={contractor.name}
                        avatarUrl={contractor.avatarUrl}
                        size="md"
                      />
                      <div>
                        <p className="font-semibold">{contractor.name}</p>
                        <Badge variant="secondary" className="mt-1 text-xs">
                          {contractor.role}
                        </Badge>
                      </div>
                    </div>
                    <ContractorFormDialog
                      contractor={contractor}
                      trigger={
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <Pencil className="h-4 w-4" />
                        </Button>
                      }
                    />
                  </div>

                  <QuickContactLinks
                    phone={contractor.phone}
                    telegram={contractor.telegram}
                    instagram={contractor.instagram}
                    facebook={contractor.facebook}
                    compact
                  />

                  <div className="border-t pt-2 text-xs text-muted-foreground">
                    {uk.contractors.shootsCount}: {contractor.shootsCount}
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
                  <TableHead>{uk.contractors.fields.name}</TableHead>
                  <TableHead>{uk.contractors.fields.role}</TableHead>
                  <TableHead>Контакти</TableHead>
                  <TableHead className="text-right">
                    {uk.contractors.shootsCount}
                  </TableHead>
                  <TableHead className="w-16 text-right">
                    {uk.common.actions}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((contractor) => (
                  <TableRow key={contractor.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2.5">
                        <ClientAvatar
                          name={contractor.name}
                          avatarUrl={contractor.avatarUrl}
                          size="sm"
                        />
                        <div>
                          <p>{contractor.name}</p>
                          {contractor.notes ? (
                            <p className="line-clamp-1 text-xs font-normal text-muted-foreground">
                              {contractor.notes}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{contractor.role}</Badge>
                    </TableCell>
                    <TableCell>
                      <QuickContactLinks
                        phone={contractor.phone}
                        telegram={contractor.telegram}
                        instagram={contractor.instagram}
                        facebook={contractor.facebook}
                        compact
                      />
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {contractor.shootsCount}
                    </TableCell>
                    <TableCell className="text-right">
                      <ContractorFormDialog
                        contractor={contractor}
                        trigger={
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <Pencil className="h-4 w-4" />
                          </Button>
                        }
                      />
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
