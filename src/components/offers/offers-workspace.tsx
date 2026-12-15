"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Currency, QuoteStatus } from "@prisma/client";
import {
  CalendarPlus,
  Check,
  ExternalLink,
  FileCheck2,
  PackagePlus,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  convertQuoteToShootAction,
  createQuoteAction,
  createServicePackageAction,
  deleteQuoteAction,
  deleteServicePackageAction,
  updateServicePackageAction,
} from "@/app/actions/offers";
import type { PublicQuoteItem } from "@/components/magic/client-quote-view";
import { CopyLinkButton } from "@/components/shared/copy-link-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { uk } from "@/lib/i18n/uk";
import { cn, formatDateUk, formatMoney } from "@/lib/utils";

export interface PackageAddon {
  id: string;
  label: string;
  price: number;
}

export interface ServicePackageRow {
  id: string;
  name: string;
  nameDe: string | null;
  nameEn: string | null;
  shootType: string | null;
  description: string | null;
  descriptionDe: string | null;
  descriptionEn: string | null;
  durationHours: number | null;
  deliverables: string | null;
  deliverablesDe: string | null;
  deliverablesEn: string | null;
  price: number;
  currency: Currency;
  depositPercent: number;
  addons: PackageAddon[];
  isActive: boolean;
}

export interface QuoteRow {
  id: string;
  token: string;
  title: string;
  leadId: string | null;
  leadTitle: string | null;
  clientId: string | null;
  clientName: string;
  status: QuoteStatus;
  currency: Currency;
  items: PublicQuoteItem[];
  notes: string | null;
  validUntil: string | null;
  depositPercent: number;
  totalAmount: number;
  viewedAt: string | null;
  acceptedAt: string | null;
  clientComment: string | null;
  createdAt: string;
}

export interface OfferClientOption {
  id: string;
  name: string;
  companyName: string | null;
}

export interface OfferLeadOption {
  id: string;
  title: string;
  clientId: string | null;
  clientName: string | null;
  currency: Currency;
  desiredDate: string | null;
}

const QUOTE_STATUS_LABEL: Record<QuoteStatus, string> = {
  DRAFT: "Чернетка",
  SENT: "Надіслано",
  VIEWED: "Переглянуто",
  ACCEPTED: "Прийнято",
  DECLINED: "Відхилено",
  EXPIRED: "Прострочено",
};

const QUOTE_STATUS_STYLE: Record<QuoteStatus, string> = {
  DRAFT: "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300",
  SENT: "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300",
  VIEWED:
    "bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300",
  ACCEPTED:
    "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300",
  DECLINED:
    "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300",
  EXPIRED:
    "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300",
};

function PackageFormDialog({
  pkg,
  trigger,
}: {
  pkg?: ServicePackageRow;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [shootType, setShootType] = useState(pkg?.shootType ?? "Portrait");
  const [currency, setCurrency] = useState<Currency>(pkg?.currency ?? "EUR");
  const [addons, setAddons] = useState<PackageAddon[]>(pkg?.addons ?? []);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function addAddonRow() {
    setAddons((prev) => [
      ...prev,
      { id: crypto.randomUUID(), label: "", price: 0 },
    ]);
  }

  function handleSubmit(formData: FormData) {
    setError(null);
    formData.set("shootType", shootType);
    formData.set("currency", currency);
    formData.set(
      "addonsJson",
      JSON.stringify(addons.filter((a) => a.label.trim().length > 0))
    );

    startTransition(async () => {
      const res = pkg?.id
        ? await updateServicePackageAction(pkg.id, formData)
        : await createServicePackageAction(formData);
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
          setShootType(pkg?.shootType ?? "Portrait");
          setCurrency(pkg?.currency ?? "EUR");
          setAddons(pkg?.addons ?? []);
          setError(null);
        }
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {pkg ? "Редагувати пакет" : "Новий пакет послуг"}
          </DialogTitle>
        </DialogHeader>
        <form action={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pkg-name">Назва пакету *</Label>
              <Input
                id="pkg-name"
                name="name"
                required
                defaultValue={pkg?.name ?? ""}
                placeholder="Портретна зйомка Standard"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Тип зйомки</Label>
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
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="pkg-price">Базова ціна *</Label>
              <Input
                id="pkg-price"
                name="price"
                type="number"
                step="0.01"
                min="0"
                required
                defaultValue={pkg?.price ?? 250}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Валюта</Label>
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
            <div className="space-y-1.5">
              <Label htmlFor="pkg-hours">Тривалість (год)</Label>
              <Input
                id="pkg-hours"
                name="durationHours"
                type="number"
                step="0.5"
                min="0.5"
                defaultValue={pkg?.durationHours ?? ""}
                placeholder="1.5"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pkg-dep">Завдаток %</Label>
              <Input
                id="pkg-dep"
                name="depositPercent"
                type="number"
                min="0"
                max="100"
                defaultValue={pkg?.depositPercent ?? 30}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pkg-deliv">Що входить (результат)</Label>
            <Input
              id="pkg-deliv"
              name="deliverables"
              defaultValue={pkg?.deliverables ?? ""}
              placeholder="40 фото в авторській обробці, онлайн-галерея за 7 днів"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pkg-desc">Опис (UA)</Label>
            <Textarea
              id="pkg-desc"
              name="description"
              rows={2}
              defaultValue={pkg?.description ?? ""}
              placeholder="Допомога з позуванням, підбір образів..."
            />
          </div>

          <details className="rounded-lg border border-border bg-muted/20 p-3">
            <summary className="cursor-pointer text-xs font-semibold text-foreground">
              Переклади для публічної вітрини (DE / EN)
            </summary>
            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="pkg-name-de" className="text-xs">Назва (DE)</Label>
                  <Input
                    id="pkg-name-de"
                    name="nameDe"
                    defaultValue={pkg?.nameDe ?? ""}
                    placeholder="Familien- & Porträtshooting"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="pkg-name-en" className="text-xs">Назва (EN)</Label>
                  <Input
                    id="pkg-name-en"
                    name="nameEn"
                    defaultValue={pkg?.nameEn ?? ""}
                    placeholder="Family & Portrait Shoot"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="pkg-deliv-de" className="text-xs">Що входить (DE)</Label>
                  <Input
                    id="pkg-deliv-de"
                    name="deliverablesDe"
                    defaultValue={pkg?.deliverablesDe ?? ""}
                    placeholder="Alle Fotos farblich bearbeitet"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="pkg-deliv-en" className="text-xs">Що входить (EN)</Label>
                  <Input
                    id="pkg-deliv-en"
                    name="deliverablesEn"
                    defaultValue={pkg?.deliverablesEn ?? ""}
                    placeholder="All photos color graded"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="pkg-desc-de" className="text-xs">Опис (DE)</Label>
                  <Textarea
                    id="pkg-desc-de"
                    name="descriptionDe"
                    rows={2}
                    defaultValue={pkg?.descriptionDe ?? ""}
                    placeholder="1 Stunde Shooting inklusive..."
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="pkg-desc-en" className="text-xs">Опис (EN)</Label>
                  <Textarea
                    id="pkg-desc-en"
                    name="descriptionEn"
                    rows={2}
                    defaultValue={pkg?.descriptionEn ?? ""}
                    placeholder="1 hour photography session..."
                  />
                </div>
              </div>
            </div>
          </details>

          <div className="space-y-2 rounded-lg border bg-muted/40 p-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Додаткові опції (аддони)</Label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 gap-1 text-xs"
                onClick={addAddonRow}
              >
                <Plus className="h-3 w-3" />
                <span>Додати опцію</span>
              </Button>
            </div>
            {addons.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Наприклад: Візажист (+80 €), Оренда студії (+60 €), Експрес-ретуш (+50 €)
              </p>
            ) : (
              <div className="space-y-2">
                {addons.map((addon, idx) => (
                  <div key={addon.id} className="flex items-center gap-2">
                    <Input
                      value={addon.label}
                      onChange={(e) =>
                        setAddons((prev) =>
                          prev.map((a, i) =>
                            i === idx ? { ...a, label: e.target.value } : a
                          )
                        )
                      }
                      placeholder="Візажист / Студія..."
                      className="h-8 bg-background text-xs"
                    />
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={addon.price}
                      onChange={(e) =>
                        setAddons((prev) =>
                          prev.map((a, i) =>
                            i === idx
                              ? { ...a, price: Number(e.target.value) || 0 }
                              : a
                          )
                        )
                      }
                      className="h-8 w-24 bg-background font-mono text-xs"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() =>
                        setAddons((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error ? <p className="text-xs text-destructive">{error}</p> : null}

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
              {isPending ? uk.common.saving : uk.common.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function QuoteFormDialog({
  packages,
  clients,
  leads,
  initialLeadId,
  initialClientId,
  controlledOpen,
  onControlledOpenChange,
  trigger,
}: {
  packages: ServicePackageRow[];
  clients: OfferClientOption[];
  leads: OfferLeadOption[];
  initialLeadId?: string | null;
  initialClientId?: string | null;
  controlledOpen?: boolean;
  onControlledOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onControlledOpenChange ?? setInternalOpen;

  const initialLead = useMemo(
    () => leads.find((l) => l.id === initialLeadId) ?? null,
    [leads, initialLeadId]
  );

  const [selectedLeadId, setSelectedLeadId] = useState<string>(
    initialLead?.id ?? "__none__"
  );
  const [selectedClientId, setSelectedClientId] = useState<string>(
    initialLead?.clientId ?? "__none__"
  );
  const [clientName, setClientName] = useState<string>(
    initialLead?.clientName ?? ""
  );
  const [title, setTitle] = useState<string>(
    initialLead?.title ? `Пропозиція: ${initialLead.title}` : ""
  );
  const [currency, setCurrency] = useState<Currency>(
    initialLead?.currency ?? "EUR"
  );
  const [depositPercent, setDepositPercent] = useState<number>(30);
  const [items, setItems] = useState<PublicQuoteItem[]>([
    {
      id: crypto.randomUUID(),
      title: "Фотозйомка та обробка",
      description: "",
      price: 250,
      isOptional: false,
      isSelected: true,
    },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (initialLead) {
      setSelectedLeadId(initialLead.id);
      setSelectedClientId(initialLead.clientId ?? "__none__");
      setClientName(initialLead.clientName ?? "");
      setTitle(`Пропозиція: ${initialLead.title}`);
      setCurrency(initialLead.currency);
      return;
    }
    if (initialClientId) {
      const c = clients.find((x) => x.id === initialClientId);
      if (c) {
        setSelectedClientId(c.id);
        setClientName(c.name);
      }
    }
  }, [initialLead, initialClientId, clients]);

  function applyPackage(packageId: string) {
    const pkg = packages.find((p) => p.id === packageId);
    if (!pkg) return;
    setCurrency(pkg.currency);
    setDepositPercent(pkg.depositPercent);
    if (!title.trim()) setTitle(`Пропозиція: ${pkg.name}`);

    const nextItems: PublicQuoteItem[] = [
      {
        id: crypto.randomUUID(),
        title: pkg.name,
        description:
          [pkg.deliverables, pkg.description].filter(Boolean).join(" • ") ||
          undefined,
        price: pkg.price,
        isOptional: false,
        isSelected: true,
      },
      ...pkg.addons.map((a) => ({
        id: crypto.randomUUID(),
        title: a.label,
        price: a.price,
        isOptional: true,
        isSelected: false,
      })),
    ];
    setItems(nextItems);
  }

  function handleLeadSelect(val: string) {
    setSelectedLeadId(val);
    const l = leads.find((x) => x.id === val);
    if (l) {
      if (l.clientId) setSelectedClientId(l.clientId);
      if (l.clientName) setClientName(l.clientName);
      setTitle(`Пропозиція: ${l.title}`);
      setCurrency(l.currency);
    }
  }

  function handleClientSelect(val: string) {
    setSelectedClientId(val);
    const c = clients.find((x) => x.id === val);
    if (c) setClientName(c.name);
  }

  function handleSubmit(formData: FormData) {
    setError(null);
    formData.set("title", title);
    formData.set("clientName", clientName);
    formData.set("clientId", selectedClientId === "__none__" ? "" : selectedClientId);
    formData.set("leadId", selectedLeadId === "__none__" ? "" : selectedLeadId);
    formData.set("currency", currency);
    formData.set("depositPercent", String(depositPercent));
    formData.set(
      "itemsJson",
      JSON.stringify(items.filter((i) => i.title.trim().length > 0))
    );

    startTransition(async () => {
      const res = await createQuoteAction(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
    });
  }

  const totalPreview = items
    .filter((i) => !i.isOptional || i.isSelected)
    .reduce((sum, i) => sum + Number(i.price || 0), 0);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Створити комерційну пропозицію</DialogTitle>
        </DialogHeader>

        <form action={handleSubmit} className="space-y-4">
          {packages.length > 0 ? (
            <div className="space-y-1.5 rounded-lg border bg-muted/40 p-3">
              <Label className="text-xs">Швидко заповнити з шаблону пакета</Label>
              <Select onValueChange={applyPackage}>
                <SelectTrigger className="bg-background text-xs">
                  <SelectValue placeholder="Оберіть пакет послуг..." />
                </SelectTrigger>
                <SelectContent>
                  {packages.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} ({formatMoney(p.price, p.currency)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Прив’язати лід (необов’язково)</Label>
              <Select value={selectedLeadId} onValueChange={handleLeadSelect}>
                <SelectTrigger>
                  <SelectValue placeholder="Оберіть лід..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">— Без ліда —</SelectItem>
                  {leads.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.title} {l.clientName ? `(${l.clientName})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Прив’язати клієнта (необов’язково)</Label>
              <Select value={selectedClientId} onValueChange={handleClientSelect}>
                <SelectTrigger>
                  <SelectValue placeholder="Оберіть клієнта..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">— Без клієнта —</SelectItem>
                  {clients.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="q-title">Назва пропозиції *</Label>
              <Input
                id="q-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Портретна зйомка у Кельні"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="q-client-name">Ім’я клієнта *</Label>
              <Input
                id="q-client-name"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Олена Коваленко"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Валюта</Label>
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
            <div className="space-y-1.5">
              <Label htmlFor="q-dep">Завдаток %</Label>
              <Input
                id="q-dep"
                type="number"
                min="0"
                max="100"
                value={depositPercent}
                onChange={(e) =>
                  setDepositPercent(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="q-valid">Дійсна до</Label>
              <Input id="q-valid" name="validUntil" type="date" />
            </div>
          </div>

          <div className="space-y-2 rounded-lg border bg-muted/40 p-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs">
                Позиції пропозиції (базові та опціональні)
              </Label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 gap-1 text-xs"
                onClick={() =>
                  setItems((prev) => [
                    ...prev,
                    {
                      id: crypto.randomUUID(),
                      title: "",
                      price: 0,
                      isOptional: true,
                      isSelected: false,
                    },
                  ])
                }
              >
                <Plus className="h-3 w-3" />
                <span>Додати рядок</span>
              </Button>
            </div>

            <div className="space-y-2">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  className="grid grid-cols-1 gap-2 rounded border bg-background p-2 sm:grid-cols-12 sm:items-center"
                >
                  <div className="sm:col-span-5">
                    <Input
                      value={item.title}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, title: e.target.value } : x
                          )
                        )
                      }
                      placeholder="Назва послуги або аддона"
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Input
                      value={item.description ?? ""}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, description: e.target.value } : x
                          )
                        )
                      }
                      placeholder="Деталі..."
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.price}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x, i) =>
                            i === idx
                              ? { ...x, price: Number(e.target.value) || 0 }
                              : x
                          )
                        )
                      }
                      className="h-8 font-mono text-xs"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-1 sm:col-span-2">
                    <label className="flex cursor-pointer items-center gap-1 text-[11px]">
                      <input
                        type="checkbox"
                        checked={item.isOptional}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? {
                                    ...x,
                                    isOptional: e.target.checked,
                                    isSelected: !e.target.checked,
                                  }
                                : x
                            )
                          )
                        }
                      />
                      <span>Опція</span>
                    </label>
                    {items.length > 1 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() =>
                          setItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-1 text-xs">
              <span className="text-muted-foreground">Базова сума:</span>
              <span className="font-mono font-bold">
                {formatMoney(totalPreview, currency)}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="q-notes">Умови / Нотатка для клієнта</Label>
            <Textarea
              id="q-notes"
              name="notes"
              rows={2}
              placeholder="Перенесення зйомки можливе за 48 годин без втрати завдатку."
            />
          </div>

          {error ? <p className="text-xs text-destructive">{error}</p> : null}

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
              {isPending ? "Створення..." : "Створити і отримати лінк"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ConvertQuoteDialog({ quote }: { quote: QuoteRow }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [startTime, setStartTime] = useState(() => {
    const d = new Date(Date.now() + 3 * 86_400_000);
    d.setHours(12, 0, 0, 0);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T12:00`;
  });
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleConvert() {
    setError(null);
    startTransition(async () => {
      const res = await convertQuoteToShootAction(quote.id, startTime);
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
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="h-8 gap-1 text-xs">
          <CalendarPlus className="h-3.5 w-3.5 text-emerald-600" />
          <span>У зйомку</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Створити зйомку з пропозиції</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Клієнт: <strong>{quote.clientName}</strong> • Сума:{" "}
            <strong>{formatMoney(quote.totalAmount, quote.currency)}</strong>
          </p>
          <div className="space-y-1.5">
            <Label htmlFor={`conv-dt-${quote.id}`}>Дата та час початку</Label>
            <Input
              id={`conv-dt-${quote.id}`}
              type="datetime-local"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
          </div>
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
            {uk.common.cancel}
          </Button>
          <Button onClick={handleConvert} disabled={isPending}>
            {isPending ? "Створення..." : "Створити зйомку"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function OffersWorkspace({
  packages,
  quotes,
  clients,
  leads,
}: {
  packages: ServicePackageRow[];
  quotes: QuoteRow[];
  clients: OfferClientOption[];
  leads: OfferLeadOption[];
}) {
  const [quickLeadId, setQuickLeadId] = useState<string | null>(null);
  const [quickClientId, setQuickClientId] = useState<string | null>(null);
  const [quickQuoteOpen, setQuickQuoteOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const leadId = params.get("leadId");
    const clientId = params.get("clientId");
    if (leadId || clientId) {
      if (leadId) setQuickLeadId(leadId);
      if (clientId) setQuickClientId(clientId);
      setQuickQuoteOpen(true);
      params.delete("leadId");
      params.delete("clientId");
      const next = params.toString();
      window.history.replaceState(null, "", next ? `?${next}` : window.location.pathname);
    }
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-light tracking-[-0.02em] sm:text-3xl">
            Пакети та комерційні пропозиції
          </h1>
          <p className="text-sm text-muted-foreground">
            Готові тарифи та персональні Magic Links для швидкого погодження ціни з клієнтом
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PackageFormDialog
            trigger={
              <Button size="sm" variant="outline" className="gap-1.5">
                <PackagePlus className="h-4 w-4" />
                <span>Новий пакет</span>
              </Button>
            }
          />
          <QuoteFormDialog
            packages={packages}
            clients={clients}
            leads={leads}
            trigger={
              <Button size="sm" className="gap-1.5">
                <Plus className="h-4 w-4" />
                <span>Нова пропозиція</span>
              </Button>
            }
          />
          <QuoteFormDialog
            packages={packages}
            clients={clients}
            leads={leads}
            initialLeadId={quickLeadId}
            initialClientId={quickClientId}
            controlledOpen={quickQuoteOpen}
            onControlledOpenChange={setQuickQuoteOpen}
          />
        </div>
      </div>

      <Tabs defaultValue="quotes" className="space-y-4">
        <TabsList>
          <TabsTrigger value="quotes" className="gap-1.5">
            <FileCheck2 className="h-4 w-4" />
            <span>Пропозиції ({quotes.length})</span>
          </TabsTrigger>
          <TabsTrigger value="packages" className="gap-1.5">
            <Sparkles className="h-4 w-4" />
            <span>Пакети послуг ({packages.length})</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="quotes" className="space-y-3">
          {quotes.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                Комерційних пропозицій ще немає — створіть першу, обравши пакет або ввівши позиції.
              </CardContent>
            </Card>
          ) : (
            quotes.map((q) => (
              <Card key={q.id}>
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{q.title}</span>
                      <Badge
                        variant="outline"
                        className={cn("text-[11px]", QUOTE_STATUS_STYLE[q.status])}
                      >
                        {QUOTE_STATUS_LABEL[q.status]}
                      </Badge>
                      <span className="font-mono text-sm font-bold">
                        {formatMoney(q.totalAmount, q.currency)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Клієнт: <strong>{q.clientName}</strong> • Створено:{" "}
                      {formatDateUk(q.createdAt)}
                      {q.validUntil ? ` • Дійсна до ${formatDateUk(q.validUntil)}` : ""}
                      {q.acceptedAt ? ` • Підтверджено ${formatDateUk(q.acceptedAt)}` : ""}
                    </p>
                    {q.clientComment ? (
                      <p className="rounded bg-muted/40 px-2 py-1 text-xs text-foreground">
                        Коментар клієнта: {q.clientComment}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <CopyLinkButton
                      path={`/s/quote/${q.token}`}
                      label={uk.common.copyLink}
                    />
                    <Button asChild size="sm" variant="outline" className="h-8 gap-1 text-xs">
                      <Link href={`/s/quote/${q.token}`} target="_blank">
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Відкрити</span>
                      </Link>
                    </Button>
                    <ConvertQuoteDialog quote={q} />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      disabled={isPending}
                      onClick={() => {
                        if (!window.confirm(uk.common.confirmDelete)) return;
                        startTransition(async () => {
                          await deleteQuoteAction(q.id);
                        });
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="packages">
          {packages.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                Пакетів послуг ще немає — додайте типові тарифи («Портрет», «Весілля», «Репортаж»).
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {packages.map((pkg) => (
                <Card key={pkg.id} className="flex flex-col">
                  <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
                    <div className="min-w-0">
                      <CardTitle className="text-base leading-snug">
                        {pkg.name}
                      </CardTitle>
                      {pkg.shootType && pkg.shootType in uk.shoots.types ? (
                        <Badge variant="outline" className="mt-1 text-[10px]">
                          {uk.shoots.types[pkg.shootType as keyof typeof uk.shoots.types]}
                        </Badge>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <PackageFormDialog
                        pkg={pkg}
                        trigger={
                          <Button variant="ghost" size="icon" className="h-7 w-7">
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        }
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        disabled={isPending}
                        onClick={() => {
                          if (!window.confirm(uk.common.confirmDelete)) return;
                          startTransition(async () => {
                            await deleteServicePackageAction(pkg.id);
                          });
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="flex-1 space-y-2.5 text-xs">
                    <div className="flex items-baseline justify-between border-b pb-2">
                      <span className="font-mono text-xl font-bold">
                        {formatMoney(pkg.price, pkg.currency)}
                      </span>
                      <span className="text-muted-foreground">
                        {pkg.durationHours ? `${pkg.durationHours} год · ` : ""}
                        завдаток {pkg.depositPercent}%
                      </span>
                    </div>
                    {pkg.deliverables ? (
                      <p className="font-medium text-foreground">
                        <Check className="mr-1 inline h-3 w-3 text-emerald-600" />
                        {pkg.deliverables}
                      </p>
                    ) : null}
                    {pkg.description ? (
                      <p className="text-muted-foreground">{pkg.description}</p>
                    ) : null}
                    {pkg.addons.length > 0 ? (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {pkg.addons.map((a) => (
                          <Badge key={a.id} variant="secondary" className="text-[10px]">
                            + {a.label} ({formatMoney(a.price, pkg.currency)})
                          </Badge>
                        ))}
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
