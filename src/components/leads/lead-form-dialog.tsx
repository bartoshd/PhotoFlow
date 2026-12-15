"use client";

import { useState, useTransition } from "react";
import type { Currency, LeadStatus } from "@prisma/client";
import { Trash2 } from "lucide-react";
import {
  createLeadAction,
  deleteLeadAction,
  updateLeadAction,
} from "@/app/actions/leads";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { uk } from "@/lib/i18n/uk";
import { toDateInputValue } from "@/lib/utils";

import type { ActivityFeedItem } from "@/components/shared/crm-helpers";

export interface SimpleClientOption {
  id: string;
  name: string;
  companyName: string | null;
}

export interface LeadItem {
  id: string;
  title: string;
  clientId: string | null;
  clientName: string | null;
  clientPhone?: string | null;
  clientWhatsapp?: string | null;
  clientTelegram?: string | null;
  clientInstagram?: string | null;
  clientFacebook?: string | null;
  clientAvatarUrl?: string | null;
  clientLanguage?: string | null;
  clientEmail?: string | null;
  status: LeadStatus;
  source: string | null;
  estimatedPrice: number | null;
  currency: Currency;
  desiredDate: string | null;
  nextActionAt?: string | null;
  nextActionNote?: string | null;
  stageChangedAt?: string;
  lostReason?: string | null;
  notes: string | null;
  shootId: string | null;
  brief?: {
    language: string;
    facebook?: string | null;
    shootType: string | null;
    location: string | null;
    budget: string | null;
    moodNotes: string | null;
    referencesText: string | null;
  } | null;
  activities?: ActivityFeedItem[];
}

const LEAD_STATUS_ORDER: LeadStatus[] = [
  "NEW",
  "PRICE_SENT",
  "SCHEDULING",
  "AWAITING_DEPOSIT",
  "BOOKED",
  "COMPLETED",
  "LOST",
];

export const LOST_REASON_PRESETS = [
  "Ціна / бюджет",
  "Дата вже зайнята",
  "Не вийшов на звʼязок",
  "Обрали іншого фотографа",
  "Зміна планів клієнта",
] as const;

export function LeadFormDialog({
  lead,
  clients,
  defaultStatus = "NEW",
  defaultClientId,
  trigger,
  controlledOpen,
  onControlledOpenChange,
}: {
  lead?: LeadItem;
  clients: SimpleClientOption[];
  defaultStatus?: LeadStatus;
  defaultClientId?: string;
  trigger?: React.ReactNode;
  controlledOpen?: boolean;
  onControlledOpenChange?: (open: boolean) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onControlledOpenChange ?? setInternalOpen;
  const [status, setStatus] = useState<LeadStatus>(lead?.status ?? defaultStatus);
  const [clientId, setClientId] = useState<string>(
    lead?.clientId ?? defaultClientId ?? "__none__"
  );
  const [currency, setCurrency] = useState<Currency>(lead?.currency ?? "EUR");
  const [lostReason, setLostReason] = useState<string>(lead?.lostReason ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const isEdit = Boolean(lead?.id);

  function handleSubmit(formData: FormData) {
    setError(null);
    formData.set("status", status);
    formData.set("currency", currency);
    formData.set("clientId", clientId === "__none__" ? "" : clientId);
    formData.set("lostReason", status === "LOST" ? lostReason : "");

    startTransition(async () => {
      const res =
        isEdit && lead?.id
          ? await updateLeadAction(lead.id, formData)
          : await createLeadAction(formData);

      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
    });
  }

  function handleDelete() {
    if (!lead?.id) return;
    if (!window.confirm(uk.common.confirmDelete)) return;
    setError(null);
    startTransition(async () => {
      const res = await deleteLeadAction(lead.id);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setStatus(lead?.status ?? defaultStatus);
          setClientId(lead?.clientId ?? defaultClientId ?? "__none__");
          setCurrency(lead?.currency ?? "EUR");
          setLostReason(lead?.lostReason ?? "");
          setError(null);
        }
      }}
    >
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? uk.leads.editLead : uk.leads.addLead}
          </DialogTitle>
        </DialogHeader>

        <form action={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="lead-title">{uk.leads.fields.title} *</Label>
            <Input
              id="lead-title"
              name="title"
              required
              defaultValue={lead?.title ?? ""}
              placeholder="Весільна зйомка / Портрет у студії"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>{uk.leads.fields.status}</Label>
              <Select
                value={status}
                onValueChange={(v) => setStatus(v as LeadStatus)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LEAD_STATUS_ORDER.map((s) => (
                    <SelectItem key={s} value={s}>
                      {uk.leads.statuses[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="lead-source">{uk.leads.fields.source}</Label>
              <Input
                id="lead-source"
                name="source"
                defaultValue={lead?.source ?? ""}
                placeholder="Instagram, Сайт, Рекомендація"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>{uk.leads.fields.client}</Label>
            <Select value={clientId} onValueChange={setClientId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">{uk.leads.fields.noClient}</SelectItem>
                {clients.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.companyName ? `${c.name} (${c.companyName})` : c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {clientId === "__none__" ? (
            <div className="space-y-2">
              <Label htmlFor="lead-new-client">
                {uk.leads.fields.newClientName}
              </Label>
              <Input
                id="lead-new-client"
                name="newClientName"
                placeholder="Напр.: Марія Савченко"
              />
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="lead-price">
                {uk.leads.fields.estimatedPrice}
              </Label>
              <Input
                id="lead-price"
                name="estimatedPrice"
                type="number"
                step="0.01"
                min="0"
                defaultValue={lead?.estimatedPrice ?? ""}
                placeholder="350"
              />
            </div>
            <div className="space-y-2">
              <Label>{uk.leads.fields.currency}</Label>
              <Select
                value={currency}
                onValueChange={(v) => setCurrency(v as Currency)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="EUR">EUR (€)</SelectItem>
                  <SelectItem value="UAH">UAH (₴)</SelectItem>
                  <SelectItem value="USD">USD ($)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2 space-y-2 sm:col-span-1">
              <Label htmlFor="lead-date">{uk.leads.fields.desiredDate}</Label>
              <Input
                id="lead-date"
                name="desiredDate"
                type="date"
                defaultValue={toDateInputValue(lead?.desiredDate)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-lg border bg-muted/40 p-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="lead-next-at">Наступний контакт (нагадування)</Label>
              <Input
                id="lead-next-at"
                name="nextActionAt"
                type="date"
                defaultValue={toDateInputValue(lead?.nextActionAt)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lead-next-note">Що зробити</Label>
              <Input
                id="lead-next-note"
                name="nextActionNote"
                defaultValue={lead?.nextActionNote ?? ""}
                placeholder="Надіслати договір / нагадати про дату"
              />
            </div>
          </div>

          {status === "LOST" ? (
            <div className="space-y-2 rounded-lg border border-rose-700/25 bg-rose-50/40 p-3 dark:border-rose-500/30 dark:bg-rose-950/20">
              <Label htmlFor="lead-lost-reason" className="text-xs">
                Причина втрати ліда
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {LOST_REASON_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setLostReason(preset)}
                    className={`rounded-[4px] border px-2 py-0.5 text-[11px] transition-colors ${
                      lostReason === preset
                        ? "border-rose-600 bg-rose-600 text-white"
                        : "border-border bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <Input
                id="lead-lost-reason"
                value={lostReason}
                onChange={(e) => setLostReason(e.target.value)}
                placeholder="Або вкажіть іншу причину..."
                className="h-8 text-xs"
              />
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="lead-notes">{uk.leads.fields.notes}</Label>
            <Textarea
              id="lead-notes"
              name="notes"
              rows={3}
              defaultValue={lead?.notes ?? ""}
              placeholder="Деталі запиту, локація, побажання..."
            />
          </div>

          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}

          <DialogFooter className="flex-row justify-between gap-2 sm:justify-between">
            {isEdit ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={handleDelete}
                disabled={isPending}
              >
                <Trash2 className="h-4 w-4" />
                <span>{uk.common.delete}</span>
              </Button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={isPending}
              >
                {uk.common.cancel}
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? uk.common.saving : uk.common.save}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
