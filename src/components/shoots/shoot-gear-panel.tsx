"use client";

import { useState, useTransition } from "react";
import {
  AlertTriangle,
  CheckSquare,
  ListChecks,
  Plus,
  Settings2,
  Square,
  Trash2,
} from "lucide-react";
import {
  addGearItemAction,
  applyGearPresetAction,
  createGearPresetAction,
  deleteGearItemAction,
  deleteGearPresetAction,
  toggleGearItemAction,
} from "@/app/actions/production";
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
import { Textarea } from "@/components/ui/textarea";
import { uk } from "@/lib/i18n/uk";
import { cn } from "@/lib/utils";

export interface GearPresetItem {
  id: string;
  name: string;
  items: string[];
}

export interface ShootGearRow {
  id: string;
  name: string;
  isChecked: boolean;
}

export function ShootGearPanel({
  shootId,
  items,
  presets,
  conflictsByName = {},
}: {
  shootId: string;
  items: ShootGearRow[];
  presets: GearPresetItem[];
  conflictsByName?: Record<string, string[]>;
}) {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    presets[0]?.id ?? ""
  );
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const checkedCount = items.filter((i) => i.isChecked).length;

  function handleApplyPreset() {
    if (!selectedPresetId) return;
    setError(null);
    startTransition(async () => {
      const res = await applyGearPresetAction(shootId, selectedPresetId);
      if (!res.ok) setError(res.error);
    });
  }

  function handleAddItem(formData: FormData) {
    setError(null);
    formData.set("shootId", shootId);
    startTransition(async () => {
      const res = await addGearItemAction(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      const form = document.getElementById(
        "add-gear-item-form"
      ) as HTMLFormElement | null;
      form?.reset();
    });
  }

  function handleCreatePreset(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const res = await createGearPresetAction(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (res.data?.id) setSelectedPresetId(res.data.id);
      const form = document.getElementById(
        "create-preset-form"
      ) as HTMLFormElement | null;
      form?.reset();
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <ListChecks className="h-4 w-4 text-muted-foreground" />
          <CardTitle className="text-base">{uk.production.gearTitle}</CardTitle>
          {items.length > 0 ? (
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
              {checkedCount} / {items.length}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {presets.length > 0 ? (
            <div className="flex items-center gap-1.5">
              <Select
                value={selectedPresetId}
                onValueChange={setSelectedPresetId}
              >
                <SelectTrigger className="h-8 w-44 text-xs">
                  <SelectValue placeholder="Оберіть пресет" />
                </SelectTrigger>
                <SelectContent>
                  {presets.map((p) => (
                    <SelectItem key={p.id} value={p.id} className="text-xs">
                      {p.name} ({p.items.length})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                disabled={isPending || !selectedPresetId}
                onClick={handleApplyPreset}
              >
                {uk.production.applyPreset}
              </Button>
            </div>
          ) : null}

          <Dialog open={presetsOpen} onOpenChange={setPresetsOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
                <Settings2 className="h-3.5 w-3.5" />
                <span>{uk.production.managePresets}</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Пресети спорядження</DialogTitle>
              </DialogHeader>

              <div className="space-y-4">
                {presets.length > 0 ? (
                  <div className="space-y-2">
                    {presets.map((preset) => (
                      <div
                        key={preset.id}
                        className="flex items-start justify-between gap-2 rounded-lg border p-3 text-sm"
                      >
                        <div>
                          <p className="font-medium">{preset.name}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {preset.items.join(", ")}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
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
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Створіть перший набір техніки (наприклад, «Мобільна студія» або «Репортаж»).
                  </p>
                )}

                <form
                  id="create-preset-form"
                  action={handleCreatePreset}
                  className="space-y-3 rounded-lg border bg-muted/40 p-3"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="preset-name" className="text-xs">
                      {uk.production.presetName}
                    </Label>
                    <Input
                      id="preset-name"
                      name="name"
                      required
                      placeholder="Мобільна студія"
                      className="bg-background"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="preset-items" className="text-xs">
                      {uk.production.presetItems}
                    </Label>
                    <Textarea
                      id="preset-items"
                      name="itemsText"
                      rows={3}
                      required
                      placeholder={"Камера Canon R5\n35mm f/1.4\nСпалах Godox AD200\nАкумулятори x4"}
                      className="bg-background"
                    />
                  </div>
                  <DialogFooter>
                    <Button type="submit" size="sm" disabled={isPending}>
                      Зберегти пресет
                    </Button>
                  </DialogFooter>
                </form>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{uk.production.noGear}</p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {items.map((item) => {
              const conflicts =
                conflictsByName[item.name.trim().toLowerCase()] ?? [];
              return (
                <div
                  key={item.id}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm transition-colors",
                    item.isChecked && "bg-muted/50 text-muted-foreground",
                    conflicts.length > 0 &&
                      "border-amber-300/80 dark:border-amber-700/70"
                  )}
                >
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        await toggleGearItemAction(
                          item.id,
                          !item.isChecked,
                          shootId
                        );
                      })
                    }
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    {item.isChecked ? (
                      <CheckSquare className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Square className="h-4 w-4 shrink-0 text-zinc-400" />
                    )}
                    <div className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block truncate",
                          item.isChecked && "line-through"
                        )}
                      >
                        {item.name}
                      </span>
                      {conflicts.length > 0 ? (
                        <span
                          className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium text-amber-700 dark:text-amber-300"
                          title={`Також у зйомці: ${conflicts.join(", ")}`}
                        >
                          <AlertTriangle className="h-2.5 w-2.5 shrink-0" />
                          <span className="truncate">
                            Перетин: {conflicts.join(", ")}
                          </span>
                        </span>
                      ) : null}
                    </div>
                  </button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        await deleteGearItemAction(item.id, shootId);
                      })
                    }
                    aria-label={uk.common.delete}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              );
            })}
          </div>
        )}

        <form
          id="add-gear-item-form"
          action={handleAddItem}
          className="flex gap-2 pt-1"
        >
          <Input
            name="name"
            required
            placeholder={uk.production.addGearItem}
            className="h-9"
          />
          <Button
            type="submit"
            size="sm"
            variant="secondary"
            className="h-9 shrink-0 gap-1"
            disabled={isPending}
          >
            <Plus className="h-4 w-4" />
            <span>Додати</span>
          </Button>
        </form>

        {error ? (
          <p className="text-xs text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
