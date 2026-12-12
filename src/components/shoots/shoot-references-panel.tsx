"use client";

import { useState, useTransition } from "react";
import { Check, ImagePlus, Images, Trash2, Upload } from "lucide-react";
import {
  addShootReferenceAction,
  deleteShootReferenceAction,
  toggleShootReferenceShotAction,
} from "@/app/actions/production";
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
import { cn } from "@/lib/utils";

export interface ShootReferenceItem {
  id: string;
  imageUrl: string;
  category: string | null;
  isShot: boolean;
}

const REFERENCE_CATEGORIES = ["Світло", "Поза", "Стиль", "Локація", "Деталі"];

async function compressImageToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const maxDim = 1000;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.78);
}

export function ShootReferencesPanel({
  shootId,
  references,
}: {
  shootId: string;
  references: ShootReferenceItem[];
}) {
  const [imageUrl, setImageUrl] = useState("");
  const [category, setCategory] = useState("Світло");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    formData.set("shootId", shootId);
    formData.set("imageUrl", imageUrl);
    formData.set("category", category);

    startTransition(async () => {
      const res = await addShootReferenceAction(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setImageUrl("");
    });
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setImageUrl(dataUrl);
    } catch {
      setError("Не вдалося обробити зображення");
    }
  }

  const shotCount = references.filter((r) => r.isShot).length;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-base">
          <Images className="h-4 w-4 text-muted-foreground" />
          <span>{uk.production.referencesTitle}</span>
          {references.length > 0 ? (
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
              {shotCount} / {references.length}
            </span>
          ) : null}
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        {references.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {uk.production.noReferences}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {references.map((ref) => (
              <div
                key={ref.id}
                className={cn(
                  "group relative overflow-hidden rounded-lg border bg-card transition-all",
                  ref.isShot && "ring-2 ring-emerald-500"
                )}
              >
                <a
                  href={ref.imageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="block aspect-square bg-zinc-100"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={ref.imageUrl}
                    alt={ref.category ?? "Референс"}
                    className={cn(
                      "h-full w-full object-cover transition-opacity",
                      ref.isShot && "opacity-75"
                    )}
                  />
                </a>

                {ref.category ? (
                  <Badge
                    variant="secondary"
                    className="absolute left-2 top-2 bg-background/90 text-[10px] shadow-xs"
                  >
                    {ref.category}
                  </Badge>
                ) : null}

                <div className="flex items-center justify-between gap-1 border-t p-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={ref.isShot ? "default" : "outline"}
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        await toggleShootReferenceShotAction(
                          ref.id,
                          !ref.isShot,
                          shootId
                        );
                      })
                    }
                    className={cn(
                      "h-7 flex-1 gap-1 text-xs",
                      ref.isShot && "bg-emerald-600 hover:bg-emerald-700"
                    )}
                  >
                    <Check className="h-3 w-3" />
                    <span>
                      {ref.isShot
                        ? uk.production.shotDone
                        : uk.production.markShot}
                    </span>
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        await deleteShootReferenceAction(ref.id, shootId);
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

        {/* Add Reference Form */}
        <form
          action={handleSubmit}
          className="grid grid-cols-1 gap-3 rounded-lg border bg-muted/40 p-3 sm:grid-cols-12 sm:items-end"
        >
          <div className="space-y-1 sm:col-span-6">
            <Label htmlFor="ref-url" className="text-xs">
              {uk.production.referenceUrl}
            </Label>
            <Input
              id="ref-url"
              name="imageUrl"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://... або завантажте файл праворуч"
              className="h-9 bg-background"
            />
          </div>

          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">{uk.production.referenceCategory}</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="h-9 bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {REFERENCE_CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">З пристрою</Label>
            <label className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium hover:bg-zinc-100">
              <Upload className="h-3.5 w-3.5" />
              <span>Фото</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="sr-only"
              />
            </label>
          </div>

          <div className="sm:col-span-2">
            <Button
              type="submit"
              size="sm"
              className="h-9 w-full gap-1.5"
              disabled={isPending || !imageUrl}
            >
              <ImagePlus className="h-4 w-4" />
              <span>Додати</span>
            </Button>
          </div>

          {error ? (
            <p className="text-xs text-destructive sm:col-span-12">{error}</p>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}
