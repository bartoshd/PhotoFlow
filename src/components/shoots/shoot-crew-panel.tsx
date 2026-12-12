"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import type { Currency } from "@prisma/client";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Plus,
  Trash2,
  UsersRound,
} from "lucide-react";
import {
  assignCrewToShootAction,
  removeCrewFromShootAction,
  toggleCrewPaidAction,
} from "@/app/actions/contractors";
import { ClientAvatar } from "@/components/shared/crm-helpers";
import { CopyLinkButton } from "@/components/shared/copy-link-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { uk } from "@/lib/i18n/uk";
import { formatDateTimeUk, formatMoney, toDateTimeLocalValue } from "@/lib/utils";

export interface ContractorOption {
  id: string;
  name: string;
  role: string;
}

export interface CrewAssignmentItem {
  id: string;
  contractorId: string;
  contractorName: string;
  contractorAvatarUrl?: string | null;
  role: string;
  callTime: string | null;
  fee: number;
  currency: Currency;
  isPaid: boolean;
  isConfirmed: boolean;
  confirmedAt: string | null;
  accessToken: string;
}

export function ShootCrewPanel({
  shootId,
  defaultStartTime,
  defaultCurrency,
  crew,
  contractors,
}: {
  shootId: string;
  defaultStartTime: string;
  defaultCurrency: Currency;
  crew: CrewAssignmentItem[];
  contractors: ContractorOption[];
}) {
  const [selectedContractorId, setSelectedContractorId] = useState<string>(
    contractors[0]?.id ?? ""
  );
  const [role, setRole] = useState<string>(contractors[0]?.role ?? "");
  const [currency, setCurrency] = useState<Currency>(defaultCurrency);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleContractorChange(nextId: string) {
    setSelectedContractorId(nextId);
    const found = contractors.find((c) => c.id === nextId);
    if (found) setRole(found.role);
  }

  function handleAssign(formData: FormData) {
    setError(null);
    formData.set("shootId", shootId);
    formData.set("contractorId", selectedContractorId);
    formData.set("role", role);
    formData.set("currency", currency);

    startTransition(async () => {
      const res = await assignCrewToShootAction(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      const form = document.getElementById(
        "assign-crew-form"
      ) as HTMLFormElement | null;
      form?.reset();
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <UsersRound className="h-4 w-4 text-muted-foreground" />
          <span>{uk.production.crewSectionTitle}</span>
        </CardTitle>
        <Link
          href="/contractors"
          className="text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          Довідник команди →
        </Link>
      </CardHeader>
      <CardContent className="space-y-4">
        {crew.length === 0 ? (
          <p className="text-sm text-muted-foreground">{uk.production.noCrew}</p>
        ) : (
          <div className="space-y-2.5">
            {crew.map((member) => (
              <div
                key={member.id}
                className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <ClientAvatar
                      name={member.contractorName}
                      avatarUrl={member.contractorAvatarUrl}
                      size="sm"
                    />
                    <span className="font-medium">{member.contractorName}</span>
                    <Badge variant="secondary" className="text-xs">
                      {member.role}
                    </Badge>
                    {member.isConfirmed ? (
                      <Badge className="gap-1 bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                        <CheckCircle2 className="h-3 w-3" />
                        {uk.production.confirmed}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="gap-1 text-amber-700 border-amber-300 bg-amber-50">
                        <Clock className="h-3 w-3" />
                        {uk.production.awaitingConfirmation}
                      </Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      Call Time:{" "}
                      {formatDateTimeUk(member.callTime ?? defaultStartTime)}
                    </span>
                    <span>•</span>
                    <span>
                      {uk.production.fee}:{" "}
                      <strong>{formatMoney(member.fee, member.currency)}</strong>
                    </span>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          await toggleCrewPaidAction(
                            member.id,
                            !member.isPaid,
                            shootId
                          );
                        })
                      }
                      className="underline hover:text-foreground"
                    >
                      {member.isPaid ? uk.common.paid : uk.common.unpaid}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <CopyLinkButton
                    path={`/s/crew/${member.accessToken}`}
                    label={uk.production.crewLinkLabel}
                  />
                  <Button asChild variant="ghost" size="icon" className="h-8 w-8">
                    <Link
                      href={`/s/crew/${member.accessToken}`}
                      target="_blank"
                      title={uk.common.open}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        await removeCrewFromShootAction(member.id, shootId);
                      })
                    }
                    aria-label={uk.common.delete}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {contractors.length === 0 ? (
          <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
            Спочатку додайте підрядників у розділі{" "}
            <Link href="/contractors" className="font-medium underline">
              «Команда»
            </Link>
            .
          </p>
        ) : (
          <form
            id="assign-crew-form"
            action={handleAssign}
            className="grid grid-cols-1 gap-3 rounded-lg border bg-zinc-50/70 p-3 sm:grid-cols-12 sm:items-end"
          >
            <div className="space-y-1 sm:col-span-3">
              <Label className="text-xs">Підрядник</Label>
              <Select
                value={selectedContractorId}
                onValueChange={handleContractorChange}
              >
                <SelectTrigger className="h-9 bg-background">
                  <SelectValue placeholder="Оберіть" />
                </SelectTrigger>
                <SelectContent>
                  {contractors.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} ({c.role})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="crew-role" className="text-xs">
                Роль на зйомці
              </Label>
              <Input
                id="crew-role"
                name="role"
                required
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="h-9 bg-background"
              />
            </div>

            <div className="space-y-1 sm:col-span-3">
              <Label htmlFor="crew-calltime" className="text-xs">
                {uk.production.callTime}
              </Label>
              <Input
                id="crew-calltime"
                name="callTime"
                type="datetime-local"
                defaultValue={toDateTimeLocalValue(defaultStartTime)}
                className="h-9 bg-background"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="crew-fee" className="text-xs">
                {uk.production.fee}
              </Label>
              <Input
                id="crew-fee"
                name="fee"
                type="number"
                step="0.01"
                min="0"
                defaultValue="0"
                className="h-9 bg-background"
              />
            </div>

            <div className="space-y-1 sm:col-span-1">
              <Label className="text-xs">Валюта</Label>
              <Select
                value={currency}
                onValueChange={(v) => setCurrency(v as Currency)}
              >
                <SelectTrigger className="h-9 bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="EUR">EUR</SelectItem>
                  <SelectItem value="UAH">UAH</SelectItem>
                  <SelectItem value="USD">USD</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="sm:col-span-1">
              <Button
                type="submit"
                size="sm"
                className="h-9 w-full gap-1"
                disabled={isPending}
              >
                <Plus className="h-4 w-4" />
                <span className="sm:hidden">{uk.production.assignCrew}</span>
              </Button>
            </div>

            {error ? (
              <p className="text-xs text-destructive sm:col-span-12">{error}</p>
            ) : null}
          </form>
        )}
      </CardContent>
    </Card>
  );
}
