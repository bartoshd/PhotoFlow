"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Currency } from "@prisma/client";
import { CalendarCheck2 } from "lucide-react";
import { convertLeadToShootAction } from "@/app/actions/leads";
import type { LeadItem, SimpleClientOption } from "@/components/leads/lead-form-dialog";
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
import { uk } from "@/lib/i18n/uk";
import {
  addHoursToDateTimeLocal,
  syncEndDateWithStartDate,
  toDateTimeLocalValue,
} from "@/lib/utils";

export function ConvertToShootDialog({
  lead,
  clients,
  trigger,
}: {
  lead: LeadItem;
  clients: SimpleClientOption[];
  trigger: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [clientId, setClientId] = useState<string>(lead.clientId ?? "__none__");
  const [currency, setCurrency] = useState<Currency>(lead.currency);
  const [shootType, setShootType] = useState<string>("Portrait");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const defaultStart = lead.desiredDate
    ? `${lead.desiredDate.slice(0, 10)}T12:00`
    : toDateTimeLocalValue(new Date());
  const [startVal, setStartVal] = useState(defaultStart);
  const [endVal, setEndVal] = useState(addHoursToDateTimeLocal(defaultStart, 2));

  function handleSubmit(formData: FormData) {
    setError(null);
    formData.set("leadId", lead.id);
    formData.set("clientId", clientId === "__none__" ? "" : clientId);
    formData.set("currency", currency);
    formData.set("shootType", shootType);

    startTransition(async () => {
      const res = await convertLeadToShootAction(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      if (res.data?.shootId) {
        router.push(`/shoots/${res.data.shootId}`);
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setClientId(lead.clientId ?? "__none__");
          setCurrency(lead.currency);
          const nextStart = lead.desiredDate
            ? `${lead.desiredDate.slice(0, 10)}T12:00`
            : toDateTimeLocalValue(new Date());
          setStartVal(nextStart);
          setEndVal(addHoursToDateTimeLocal(nextStart, 2));
          setError(null);
        }
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarCheck2 className="h-5 w-5 text-emerald-600" />
            <span>{uk.leads.convertToShoot}</span>
          </DialogTitle>
        </DialogHeader>

        <form action={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="convert-title">{uk.shoots.fields.title} *</Label>
            <Input
              id="convert-title"
              name="title"
              required
              defaultValue={lead.title}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>{uk.shoots.fields.shootType}</Label>
              <Select value={shootType} onValueChange={setShootType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(uk.shoots.types).map(([key, label]) => (
                    <SelectItem key={key} value={key}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="convert-location">
                {uk.shoots.fields.locationName}
              </Label>
              <Input
                id="convert-location"
                name="locationName"
                placeholder="Студія / Центр міста"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>{uk.shoots.fields.client} *</Label>
            <Select value={clientId} onValueChange={setClientId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">
                  — Створити нового клієнта —
                </SelectItem>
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
              <Label htmlFor="convert-new-client">Ім&apos;я нового клієнта *</Label>
              <Input
                id="convert-new-client"
                name="newClientName"
                required
                placeholder="Ім'я клієнта"
              />
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="convert-start">{uk.shoots.fields.startTime} *</Label>
              <Input
                id="convert-start"
                name="startTime"
                type="datetime-local"
                required
                value={startVal}
                onChange={(e) => {
                  const prevStart = startVal;
                  const nextStart = e.target.value;
                  setStartVal(nextStart);
                  setEndVal((prevEnd) =>
                    syncEndDateWithStartDate(prevStart, nextStart, prevEnd)
                  );
                }}
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="convert-end">{uk.shoots.fields.endTime}</Label>
                {endVal ? (
                  <button
                    type="button"
                    onClick={() => setEndVal("")}
                    className="text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    Очистити
                  </button>
                ) : null}
              </div>
              <Input
                id="convert-end"
                name="endTime"
                type="datetime-local"
                value={endVal}
                onChange={(e) => setEndVal(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="convert-deadline">
                {uk.shoots.fields.deliveryDeadline}
              </Label>
              <Input
                id="convert-deadline"
                name="deliveryDeadline"
                type="date"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-2">
              <Label htmlFor="convert-price">{uk.shoots.finances.price}</Label>
              <Input
                id="convert-price"
                name="price"
                type="number"
                step="0.01"
                min="0"
                defaultValue={lead.estimatedPrice ?? 0}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="convert-deposit">
                {uk.shoots.finances.deposit}
              </Label>
              <Input
                id="convert-deposit"
                name="deposit"
                type="number"
                step="0.01"
                min="0"
                defaultValue="0"
              />
            </div>
            <div className="space-y-2">
              <Label>{uk.shoots.fields.currency}</Label>
              <Select
                value={currency}
                onValueChange={(v) => setCurrency(v as Currency)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="EUR">EUR</SelectItem>
                  <SelectItem value="UAH">UAH</SelectItem>
                  <SelectItem value="USD">USD</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              {uk.common.cancel}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? uk.common.saving : uk.leads.convertToShoot}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
