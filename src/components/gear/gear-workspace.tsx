"use client";

import { useMemo, useState, useTransition } from "react";
import type { Currency } from "@prisma/client";
import {
  Check,
  LayoutGrid,
  List,
  ListChecks,
  Package,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import {
  applyGearPresetAction,
  createGearItemAction,
  createGearPresetAction,
  deleteGearPresetAction,
  deleteInventoryGearItemAction,
  updateGearItemAction,
} from "@/app/actions/production";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { uk } from "@/lib/i18n/uk";
import { cn, formatDateUk, formatMoney } from "@/lib/utils";

export interface InventoryGearItem {
  id: string;
  name: string;
  category: string;
  serialNumber: string | null;
  purchasePrice: number | null;
  currency: Currency;
  notes: string | null;
}

export interface GearPresetRow {
  id: string;
  name: string;
  items: string[];
}

export interface UpcomingShootOption {
  id: string;
  title: string;
  startTime: string;
}

function GearItemFormDialog({
  item,
  trigger,
}: {
  item?: InventoryGearItem;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState(
    item?.category ?? uk.gear.categories[0]
  );
  const [currency, setCurrency] = useState<Currency>(item?.currency ?? "EUR");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const isEdit = Boolean(item?.id);

  function handleSubmit(formData: FormData) {
    setError(null);
    formData.set("category", category);
    formData.set("currency", currency);

    startTransition(async () => {
      const res =
        isEdit && item?.id
          ? await updateGearItemAction(item.id, formData)
          : await createGearItemAction(formData);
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
          setCategory(item?.category ?? uk.gear.categories[0]);
          setCurrency(item?.currency ?? "EUR");
          setError(null);
        }
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? uk.gear.editItem : uk.gear.addItem}
          </DialogTitle>
        </DialogHeader>

        <form action={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="gear-name">{uk.gear.fields.name} *</Label>
              <Input
                id="gear-name"
                name="name"
                required
                defaultValue={item?.name ?? ""}
                placeholder="Canon EOS R5 / Sigma 35mm 1.4"
              />
            </div>

            <div className="space-y-2">
              <Label>{uk.gear.fields.category}</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {uk.gear.categories.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="gear-serial">{uk.gear.fields.serialNumber}</Label>
              <Input
                id="gear-serial"
                name="serialNumber"
                defaultValue={item?.serialNumber ?? ""}
                placeholder="S/N 12345678"
                className="font-mono text-xs"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="gear-price">{uk.gear.fields.purchasePrice}</Label>
              <Input
                id="gear-price"
                name="purchasePrice"
                type="number"
                step="0.01"
                min="0"
                defaultValue={item?.purchasePrice ?? ""}
                placeholder="2400"
              />
            </div>

            <div className="space-y-2">
              <Label>{uk.gear.fields.currency}</Label>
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

          <div className="space-y-2">
            <Label htmlFor="gear-notes">{uk.gear.fields.notes}</Label>
            <Textarea
              id="gear-notes"
              name="notes"
              rows={2}
              defaultValue={item?.notes ?? ""}
              placeholder="Стан, чохол, бленда, дата обслуговування..."
            />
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
              {isPending ? uk.common.saving : uk.common.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function QuickGearTableRow({ item }: { item: InventoryGearItem }) {
  const [serialNumber, setSerialNumber] = useState(item.serialNumber ?? "");
  const [purchasePrice, setPurchasePrice] = useState(
    item.purchasePrice !== null ? String(item.purchasePrice) : ""
  );
  const [currency, setCurrency] = useState<Currency>(item.currency);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSaveRow() {
    const fd = new FormData();
    fd.set("name", item.name);
    fd.set("category", item.category);
    fd.set("notes", item.notes ?? "");
    fd.set("serialNumber", serialNumber);
    fd.set("purchasePrice", purchasePrice);
    fd.set("currency", currency);

    startTransition(async () => {
      const res = await updateGearItemAction(item.id, fd);
      if (res.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 1800);
      }
    });
  }

  return (
    <TableRow>
      <TableCell className="min-w-[180px]">
        <div className="font-medium">{item.name}</div>
        <div className="text-[11px] text-muted-foreground">{item.category}</div>
      </TableCell>
      <TableCell className="min-w-[150px]">
        <Input
          value={serialNumber}
          onChange={(e) => setSerialNumber(e.target.value)}
          placeholder="S/N..."
          className="h-8 font-mono text-xs"
        />
      </TableCell>
      <TableCell className="w-[120px]">
        <Input
          type="number"
          step="0.01"
          min="0"
          value={purchasePrice}
          onChange={(e) => setPurchasePrice(e.target.value)}
          placeholder="0"
          className="h-8 font-mono text-xs"
        />
      </TableCell>
      <TableCell className="w-[95px]">
        <Select
          value={currency}
          onValueChange={(v) => setCurrency(v as Currency)}
        >
          <SelectTrigger className="h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="EUR">EUR</SelectItem>
            <SelectItem value="UAH">UAH</SelectItem>
            <SelectItem value="USD">USD</SelectItem>
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className="text-right">
        <Button
          type="button"
          size="sm"
          variant={saved ? "secondary" : "outline"}
          className="h-8 gap-1 text-xs"
          disabled={isPending}
          onClick={handleSaveRow}
        >
          {saved ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600" />
              <span>Збережено</span>
            </>
          ) : (
            <>
              <Save className="h-3.5 w-3.5" />
              <span>Зберегти</span>
            </>
          )}
        </Button>
      </TableCell>
    </TableRow>
  );
}

export function GearWorkspace({
  items,
  presets,
  upcomingShoots,
}: {
  items: InventoryGearItem[];
  presets: GearPresetRow[];
  upcomingShoots: UpcomingShootOption[];
}) {
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [inventoryView, setInventoryView] = useState<"cards" | "table">("cards");
  const [presetItemsText, setPresetItemsText] = useState("");
  const [targetShootId, setTargetShootId] = useState(
    upcomingShoots[0]?.id ?? ""
  );
  const [appliedPresetId, setAppliedPresetId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== "ALL" && item.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return [item.name, item.category, item.serialNumber, item.notes]
        .filter(Boolean)
        .some((f) => f!.toLowerCase().includes(q));
    });
  }, [items, query, categoryFilter]);

  const valueByCurrency = useMemo(() => {
    const map: Partial<Record<Currency, number>> = {};
    for (const i of items) {
      if (i.purchasePrice && i.purchasePrice > 0) {
        map[i.currency] = (map[i.currency] ?? 0) + i.purchasePrice;
      }
    }
    return Object.entries(map) as [Currency, number][];
  }, [items]);

  function appendToPresetDraft(name: string) {
    setPresetItemsText((prev) => {
      const existing = prev
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      if (existing.includes(name)) return prev;
      return existing.length === 0 ? name : `${existing.join("\n")}\n${name}`;
    });
  }

  function handleCreatePreset(formData: FormData) {
    setError(null);
    formData.set("itemsText", presetItemsText);
    startTransition(async () => {
      const res = await createGearPresetAction(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setPresetItemsText("");
      const form = document.getElementById(
        "gear-page-preset-form"
      ) as HTMLFormElement | null;
      form?.reset();
    });
  }

  function handleApplyToShoot(presetId: string) {
    if (!targetShootId) return;
    setError(null);
    startTransition(async () => {
      const res = await applyGearPresetAction(targetShootId, presetId);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setAppliedPresetId(presetId);
      setTimeout(() => setAppliedPresetId(null), 2500);
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-light tracking-[-0.02em] sm:text-3xl">
            {uk.gear.title}
          </h1>
          <p className="text-sm text-muted-foreground">{uk.gear.subtitle}</p>
        </div>
        <GearItemFormDialog
          trigger={
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              <span>{uk.gear.addItem}</span>
            </Button>
          }
        />
      </div>

      {/* Summary Bar */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Одиниць техніки</p>
            <p className="mt-1 text-2xl font-bold">{items.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Готових пресетів</p>
            <p className="mt-1 text-2xl font-bold">{presets.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Оціночна вартість парку</p>
            <div className="mt-1 flex flex-wrap gap-2 text-xl font-bold">
              {valueByCurrency.length === 0 ? (
                <span>0 €</span>
              ) : (
                valueByCurrency.map(([cur, amt]) => (
                  <span key={cur} className="font-mono">
                    {formatMoney(amt, cur)}
                  </span>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="inventory" className="space-y-4">
        <TabsList>
          <TabsTrigger value="inventory" className="gap-1.5">
            <Package className="h-4 w-4" />
            <span>{uk.gear.inventoryTitle}</span>
          </TabsTrigger>
          <TabsTrigger value="presets" className="gap-1.5">
            <ListChecks className="h-4 w-4" />
            <span>{uk.gear.presetsTitle}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="inventory" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Пошук техніки, серійного номера або нотаток..."
                className="pl-9"
              />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-full sm:w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Усі категорії</SelectItem>
                {uk.gear.categories.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex shrink-0 rounded-lg border bg-muted/50 p-0.5 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setInventoryView("cards")}
                className={cn(
                  "flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                  inventoryView === "cards"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Картки</span>
              </button>
              <button
                type="button"
                onClick={() => setInventoryView("table")}
                className={cn(
                  "flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                  inventoryView === "table"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <List className="h-3.5 w-3.5" />
                <span>Таблиця цін і S/N</span>
              </button>
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                {uk.gear.noItems}
              </CardContent>
            </Card>
          ) : inventoryView === "table" ? (
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Назва / Категорія</TableHead>
                    <TableHead>Серійний номер</TableHead>
                    <TableHead>Вартість</TableHead>
                    <TableHead>Валюта</TableHead>
                    <TableHead className="text-right">Дія</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredItems.map((item) => (
                    <QuickGearTableRow key={item.id} item={item} />
                  ))}
                </TableBody>
              </Table>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredItems.map((item) => (
                <Card key={item.id}>
                  <CardContent className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Badge variant="secondary" className="mb-1.5 text-[11px]">
                          {item.category}
                        </Badge>
                        <p className="font-semibold leading-snug">{item.name}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <GearItemFormDialog
                          item={item}
                          trigger={
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          }
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          disabled={isPending}
                          onClick={() => {
                            if (!window.confirm(uk.common.confirmDelete)) return;
                            startTransition(async () => {
                              await deleteInventoryGearItemAction(item.id);
                            });
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    {item.serialNumber ? (
                      <p className="font-mono text-xs text-muted-foreground">
                        S/N: {item.serialNumber}
                      </p>
                    ) : null}

                    {item.notes ? (
                      <p className="text-xs text-muted-foreground">{item.notes}</p>
                    ) : null}

                    {item.purchasePrice !== null ? (
                      <p className="border-t pt-2 font-mono text-xs font-semibold">
                        {formatMoney(item.purchasePrice, item.currency)}
                      </p>
                    ) : null}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="presets" className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Existing Presets */}
            <Card>
              <CardHeader className="space-y-2">
                <CardTitle className="text-base">
                  Збережені набори ({presets.length})
                </CardTitle>
                {upcomingShoots.length > 0 && presets.length > 0 ? (
                  <div className="flex flex-col gap-1.5 pt-1 sm:flex-row sm:items-center">
                    <span className="text-xs text-muted-foreground">
                      Швидко додати в зйомку:
                    </span>
                    <Select
                      value={targetShootId}
                      onValueChange={setTargetShootId}
                    >
                      <SelectTrigger className="h-8 flex-1 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {upcomingShoots.map((s) => (
                          <SelectItem key={s.id} value={s.id} className="text-xs">
                            {s.title} ({formatDateUk(s.startTime)})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}
              </CardHeader>
              <CardContent className="space-y-3">
                {presets.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Створіть пресет праворуч — наприклад, «Мобільна студія» або «Весільний сет».
                  </p>
                ) : (
                  presets.map((preset) => (
                    <div
                      key={preset.id}
                      className="space-y-2 rounded-lg border p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-sm">{preset.name}</p>
                        <div className="flex items-center gap-1.5">
                          {upcomingShoots.length > 0 ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 gap-1 text-xs"
                              disabled={isPending || !targetShootId}
                              onClick={() => handleApplyToShoot(preset.id)}
                            >
                              {appliedPresetId === preset.id ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-600" />
                                  <span>Додано!</span>
                                </>
                              ) : (
                                <span>У чеклист зйомки</span>
                              )}
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            disabled={isPending}
                            onClick={() =>
                              startTransition(async () => {
                                await deleteGearPresetAction(preset.id);
                              })
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {preset.items.map((itemName, idx) => (
                          <Badge
                            key={`${preset.id}-${idx}`}
                            variant="secondary"
                            className="font-normal text-xs"
                          >
                            {itemName}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Create Preset Form */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Створити новий пресет
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {items.length > 0 ? (
                  <div className="space-y-1.5">
                    <p className="text-xs text-muted-foreground">
                      Натисніть на техніку з вашого парку, щоб додати у пресет:
                    </p>
                    <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-lg border bg-muted/40 p-2">
                      {items.map((i) => (
                        <button
                          key={i.id}
                          type="button"
                          onClick={() => appendToPresetDraft(i.name)}
                          className="rounded-full border bg-background px-2.5 py-0.5 text-xs hover:bg-muted"
                        >
                          + {i.name}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                <form
                  id="gear-page-preset-form"
                  action={handleCreatePreset}
                  className="space-y-3"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="gear-preset-name">
                      {uk.production.presetName}
                    </Label>
                    <Input
                      id="gear-preset-name"
                      name="name"
                      required
                      placeholder="Репортаж / Портрет на виїзді"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="gear-preset-items">
                      {uk.production.presetItems}
                    </Label>
                    <Textarea
                      id="gear-preset-items"
                      name="itemsText"
                      rows={5}
                      required
                      value={presetItemsText}
                      onChange={(e) => setPresetItemsText(e.target.value)}
                      placeholder={"Камера Canon R5\n35mm f/1.4\nАкумулятори LP-E6NH x4\nСпалах Godox AD200"}
                    />
                  </div>
                  {error ? (
                    <p className="text-xs text-destructive">{error}</p>
                  ) : null}
                  <Button type="submit" disabled={isPending} className="w-full">
                    Зберегти пресет
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
