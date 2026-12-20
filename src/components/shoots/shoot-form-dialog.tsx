"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Currency, ShootStatus } from "@prisma/client";
import type { SimpleClientOption } from "@/components/leads/lead-form-dialog";
import {
  createShootAction,
  updateShootAction,
  type SavedLocationDto,
} from "@/app/actions/shoots";
import {
  DeadlinePresetsRow,
  SavedLocationsBar,
  addDaysToLocalInputDate,
} from "@/components/shoots/saved-locations-and-deadline";
import { LocationAutocompleteInput } from "@/components/shoots/location-autocomplete";
import { SunWeatherBadge } from "@/components/shoots/sun-weather-badge";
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
import {
  addHoursToDateTimeLocal,
  syncEndDateWithStartDate,
  toDateInputValue,
  toDateTimeLocalValue,
} from "@/lib/utils";

export interface ShootFormValues {
  id?: string;
  title: string;
  shootType: string | null;
  status: ShootStatus;
  clientId: string;
  startTime: string;
  endTime: string | null;
  deliveryDeadline: string | null;
  deadlineDaysOffset?: number | null;
  locationName: string | null;
  locationAddress: string | null;
  locationMapsUrl: string | null;
  clientNotes: string | null;
  crewNotes: string | null;
  price: number;
  deposit: number;
  isDepositPaid: boolean;
  isFullyPaid: boolean;
  isTfp?: boolean;
  currency: Currency;
}

const SHOOT_STATUSES: ShootStatus[] = [
  "PLANNED",
  "SHOT",
  "SELECTING",
  "EDITING",
  "DELIVERED",
  "CANCELLED",
];

const CREATE_NEW_CLIENT_VALUE = "__create_new_client__";

export function ShootFormDialog({
  shoot,
  clients,
  savedLocations = [],
  studioAddress = null,
  trigger,
  defaultStartTime,
  defaultClientId,
  controlledOpen,
  onControlledOpenChange,
}: {
  shoot?: ShootFormValues;
  clients: SimpleClientOption[];
  savedLocations?: SavedLocationDto[];
  studioAddress?: string | null;
  trigger?: React.ReactNode;
  defaultStartTime?: string;
  defaultClientId?: string;
  controlledOpen?: boolean;
  onControlledOpenChange?: (open: boolean) => void;
}) {
  const router = useRouter();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onControlledOpenChange ?? setInternalOpen;
  const [status, setStatus] = useState<ShootStatus>(shoot?.status ?? "PLANNED");
  const [shootType, setShootType] = useState<string>(shoot?.shootType ?? "Portrait");
  const [clientId, setClientId] = useState<string>(
    shoot?.clientId ?? defaultClientId ?? clients[0]?.id ?? ""
  );
  const [currency, setCurrency] = useState<Currency>(shoot?.currency ?? "EUR");
  const [isDepositPaid, setIsDepositPaid] = useState<boolean>(
    shoot?.isDepositPaid ?? false
  );
  const [isFullyPaid, setIsFullyPaid] = useState<boolean>(
    shoot?.isFullyPaid ?? false
  );
  const [isTfp, setIsTfp] = useState<boolean>(shoot?.isTfp ?? false);
  const initialStart = shoot?.startTime
    ? toDateTimeLocalValue(shoot.startTime)
    : defaultStartTime ?? toDateTimeLocalValue(new Date());
  const [startVal, setStartVal] = useState<string>(initialStart);
  const [endVal, setEndVal] = useState<string>(
    shoot?.endTime
      ? toDateTimeLocalValue(shoot.endTime)
      : addHoursToDateTimeLocal(initialStart, 2)
  );
  const [deadlineVal, setDeadlineVal] = useState<string>(
    toDateInputValue(shoot?.deliveryDeadline)
  );
  const [deadlineOffset, setDeadlineOffset] = useState<number | null>(
    shoot?.deadlineDaysOffset ?? null
  );
  const [clearOffset, setClearOffset] = useState<boolean>(false);
  const [locName, setLocName] = useState<string>(shoot?.locationName ?? "");
  const [locAddr, setLocAddr] = useState<string>(shoot?.locationAddress ?? "");
  const [locMaps, setLocMaps] = useState<string>(shoot?.locationMapsUrl ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const isEdit = Boolean(shoot?.id);

  function goToNewClient() {
    setOpen(false);
    router.push("/clients?new=1");
  }

  function handleSubmit(formData: FormData) {
    setError(null);
    formData.set("status", status);
    formData.set("shootType", shootType);
    formData.set("clientId", clientId);
    formData.set("currency", currency);
    formData.set("isDepositPaid", String(isDepositPaid));
    formData.set("isFullyPaid", String(isFullyPaid));
    formData.set("isTfp", String(isTfp));
    if (deadlineOffset) {
      formData.set("deadlineDaysOffset", String(deadlineOffset));
    }
    if (clearOffset) {
      formData.set("clearDeadlineOffset", "1");
    }

    startTransition(async () => {
      const res =
        isEdit && shoot?.id
          ? await updateShootAction(shoot.id, formData)
          : await createShootAction(formData);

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
          setStatus(shoot?.status ?? "PLANNED");
          setShootType(shoot?.shootType ?? "Portrait");
          setClientId(shoot?.clientId ?? defaultClientId ?? clients[0]?.id ?? "");
          setCurrency(shoot?.currency ?? "EUR");
          setIsDepositPaid(shoot?.isDepositPaid ?? false);
          setIsFullyPaid(shoot?.isFullyPaid ?? false);
          setIsTfp(shoot?.isTfp ?? false);
          const nextStart = shoot?.startTime
            ? toDateTimeLocalValue(shoot.startTime)
            : defaultStartTime ?? toDateTimeLocalValue(new Date());
          setStartVal(nextStart);
          setEndVal(
            shoot?.endTime
              ? toDateTimeLocalValue(shoot.endTime)
              : addHoursToDateTimeLocal(nextStart, 2)
          );
          setDeadlineVal(toDateInputValue(shoot?.deliveryDeadline));
          setDeadlineOffset(shoot?.deadlineDaysOffset ?? null);
          setClearOffset(false);
          setLocName(shoot?.locationName ?? "");
          setLocAddr(shoot?.locationAddress ?? "");
          setLocMaps(shoot?.locationMapsUrl ?? "");
          setError(null);
        }
      }}
    >
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent className="max-h-[88dvh] overflow-y-auto p-5 sm:max-w-2xl sm:p-6">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? uk.shoots.editShoot : uk.shoots.addShoot}
          </DialogTitle>
        </DialogHeader>

        {clients.length === 0 ? (
          <div className="space-y-3 py-4">
            <p className="text-sm text-muted-foreground">
              Спочатку додайте хоча б одного клієнта у розділі «Клієнти».
            </p>
            <Button type="button" onClick={goToNewClient}>
              + Додати нового клієнта
            </Button>
          </div>
        ) : (
          <form action={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="shoot-title">{uk.shoots.fields.title} *</Label>
              <Input
                id="shoot-title"
                name="title"
                required
                defaultValue={shoot?.title ?? ""}
                placeholder="Портретна зйомка в центрі"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label>{uk.shoots.fields.client} *</Label>
                <Select
                  value={clientId}
                  onValueChange={(value) => {
                    if (value === CREATE_NEW_CLIENT_VALUE) {
                      goToNewClient();
                      return;
                    }
                    setClientId(value);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Оберіть клієнта" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.companyName ? `${c.name} (${c.companyName})` : c.name}
                      </SelectItem>
                    ))}
                    <SelectItem
                      value={CREATE_NEW_CLIENT_VALUE}
                      className="mt-1 border-t font-medium text-primary focus:text-primary"
                    >
                      + Додати нового клієнта
                    </SelectItem>
                  </SelectContent>
                </Select>
                {clients.find((c) => c.id === clientId)?.name.trim().toLowerCase() ===
                "новий клієнт" ? (
                  <p className="text-[11px] leading-tight text-[var(--brand-orange-text)]">
                    Тимчасовий клієнт із Telegram — оберіть існуючого клієнта зі списку вище.
                  </p>
                ) : null}
              </div>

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
                <Label>{uk.shoots.fields.status}</Label>
                <Select
                  value={status}
                  onValueChange={(v) => setStatus(v as ShootStatus)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SHOOT_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {uk.shoots.statuses[s]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="shoot-start">
                  {uk.shoots.fields.startTime} *
                </Label>
                <Input
                  id="shoot-start"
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
                    if (deadlineOffset) {
                      const nextDl = addDaysToLocalInputDate(
                        nextStart,
                        deadlineOffset
                      );
                      if (nextDl) setDeadlineVal(nextDl);
                    }
                  }}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="shoot-end">{uk.shoots.fields.endTime}</Label>
                  {endVal ? (
                    <button
                      type="button"
                      onClick={() => setEndVal("")}
                      className="text-[11px] text-muted-foreground hover:text-foreground"
                    >
                      Очистити
                    </button>
                  ) : startVal ? (
                    <button
                      type="button"
                      onClick={() =>
                        setEndVal(addHoursToDateTimeLocal(startVal, 2))
                      }
                      className="text-[11px] text-[var(--brand-orange-text)] hover:underline"
                    >
                      Той самий день (+2г)
                    </button>
                  ) : null}
                </div>
                <Input
                  id="shoot-end"
                  name="endTime"
                  type="datetime-local"
                  value={endVal}
                  onChange={(e) => setEndVal(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="shoot-deadline">
                  {uk.shoots.fields.deliveryDeadline}
                </Label>
                <Input
                  id="shoot-deadline"
                  name="deliveryDeadline"
                  type="date"
                  value={deadlineVal}
                  onChange={(e) => {
                    setDeadlineVal(e.target.value);
                    setDeadlineOffset(null);
                    setClearOffset(true);
                  }}
                />
                <DeadlinePresetsRow
                  activeOffset={deadlineOffset}
                  onSelectPreset={(days) => {
                    setDeadlineOffset(days);
                    setClearOffset(false);
                    const nextDl = addDaysToLocalInputDate(startVal, days);
                    if (nextDl) setDeadlineVal(nextDl);
                  }}
                />
              </div>
            </div>

            <SunWeatherBadge
              dateOrIso={startVal}
              endTimeIso={endVal || null}
              locationName={locName}
              locationAddress={locAddr}
              locationMapsUrl={locMaps}
              studioAddress={studioAddress}
              checkTimeOverlap
            />

            <SavedLocationsBar
              locations={savedLocations}
              currentName={locName}
              currentAddress={locAddr}
              currentMapsUrl={locMaps}
              onPick={(loc) => {
                setLocName(loc.name);
                setLocAddr(loc.address ?? "");
                setLocMaps(loc.mapsUrl ?? "");
              }}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="shoot-loc-name">
                  {uk.shoots.fields.locationName}
                </Label>
                <Input
                  id="shoot-loc-name"
                  name="locationName"
                  value={locName}
                  onChange={(e) => setLocName(e.target.value)}
                  placeholder="Лофт-студія Light"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="shoot-loc-addr">
                  {uk.shoots.fields.locationAddress}
                </Label>
                <LocationAutocompleteInput
                  id="shoot-loc-addr"
                  name="locationAddress"
                  value={locAddr}
                  onChange={setLocAddr}
                  onPickPlace={(place) => {
                    if (!locName.trim()) {
                      setLocName(place.title);
                    }
                    setLocMaps(place.mapsUrl);
                  }}
                  placeholder="Почніть вводити вулицю, площу або місто..."
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="shoot-loc-maps">
                  {uk.shoots.fields.locationMapsUrl}
                </Label>
                <Input
                  id="shoot-loc-maps"
                  name="locationMapsUrl"
                  type="url"
                  value={locMaps}
                  onChange={(e) => setLocMaps(e.target.value)}
                  placeholder="https://maps.google.com/..."
                />
              </div>
            </div>

            {/* Finances */}
            <div className="space-y-3 rounded-lg border bg-muted/40 p-3">
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="shoot-price">{uk.shoots.finances.price}</Label>
                  <Input
                    id="shoot-price"
                    name="price"
                    type="number"
                    step="0.01"
                    min="0"
                    defaultValue={shoot?.price ?? 0}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="shoot-deposit">
                    {uk.shoots.finances.deposit}
                  </Label>
                  <Input
                    id="shoot-deposit"
                    name="deposit"
                    type="number"
                    step="0.01"
                    min="0"
                    defaultValue={shoot?.deposit ?? 0}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{uk.shoots.fields.currency}</Label>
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
              </div>

              <div className="flex flex-wrap gap-6 pt-1 text-sm">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isDepositPaid}
                    onChange={(e) => setIsDepositPaid(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-300"
                  />
                  <span>{uk.shoots.finances.depositPaid}</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isFullyPaid}
                    onChange={(e) => setIsFullyPaid(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-300"
                  />
                  <span>{uk.shoots.finances.fullyPaid}</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isTfp}
                    onChange={(e) => setIsTfp(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-300"
                  />
                  <span>TFP (творча зйомка)</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="shoot-client-notes">
                  {uk.shoots.fields.clientNotes}
                </Label>
                <Textarea
                  id="shoot-client-notes"
                  name="clientNotes"
                  rows={2}
                  defaultValue={shoot?.clientNotes ?? ""}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="shoot-crew-notes">
                  {uk.shoots.fields.crewNotes}
                </Label>
                <Textarea
                  id="shoot-crew-notes"
                  name="crewNotes"
                  rows={2}
                  defaultValue={shoot?.crewNotes ?? ""}
                />
              </div>
            </div>

            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}

            <DialogFooter className="pt-2">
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
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
