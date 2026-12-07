"use client";

import { useState, useTransition } from "react";
import { Check, Copy, Heart, ImagePlus, Trash2, Upload } from "lucide-react";
import {
  addProofingImagesAction,
  deleteProofingImageAction,
} from "@/app/actions/proofing";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { uk } from "@/lib/i18n/uk";
import { cn } from "@/lib/utils";

export interface ProofingImageRow {
  id: string;
  filename: string;
  previewUrl: string;
  isFavorite: boolean;
  comment: string | null;
}

async function compressProofingPreview(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const maxDim = 1400;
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
  return canvas.toDataURL("image/jpeg", 0.72);
}

function stripExtension(name: string): string {
  return name.replace(/\.[^/.]+$/, "");
}

export function ShootProofingPanel({
  shootId,
  images,
}: {
  shootId: string;
  images: ProofingImageRow[];
}) {
  const [filename, setFilename] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [copiedLr, setCopiedLr] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const favorites = images.filter((i) => i.isFavorite);
  const lightroomString = favorites
    .map((i) => stripExtension(i.filename))
    .join(", ");

  async function handleCopyLightroom() {
    if (!lightroomString) return;
    try {
      await navigator.clipboard.writeText(lightroomString);
      setCopiedLr(true);
      setTimeout(() => setCopiedLr(false), 2500);
    } catch {
      window.prompt("Рядок для Lightroom:", lightroomString);
    }
  }

  async function handleMultiUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setError(null);

    const files = Array.from(fileList).slice(0, 20);
    try {
      const prepared: { filename: string; previewUrl: string }[] = [];
      for (const file of files) {
        const compressed = await compressProofingPreview(file);
        prepared.push({
          filename: stripExtension(file.name),
          previewUrl: compressed,
        });
      }

      // Upload in chunks of 5 to keep payloads fast on serverless
      startTransition(async () => {
        for (let i = 0; i < prepared.length; i += 5) {
          const chunk = prepared.slice(i, i + 5);
          const res = await addProofingImagesAction(shootId, chunk);
          if (!res.ok) {
            setError(res.error);
            break;
          }
        }
      });
    } catch {
      setError("Не вдалося обробити зображення");
    } finally {
      e.target.value = "";
    }
  }

  function handleAddSingleUrl(e: React.FormEvent) {
    e.preventDefault();
    if (!filename.trim() || !previewUrl.trim()) return;
    setError(null);
    startTransition(async () => {
      const res = await addProofingImagesAction(shootId, [
        { filename: stripExtension(filename.trim()), previewUrl: previewUrl.trim() },
      ]);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setFilename("");
      setPreviewUrl("");
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Heart className="h-4 w-4 text-rose-500" />
            <span>{uk.proofing.title}</span>
            {images.length > 0 ? (
              <Badge variant="secondary" className="text-xs">
                {favorites.length} ❤️ / {images.length}
              </Badge>
            ) : null}
          </CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {uk.proofing.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={favorites.length === 0}
            onClick={handleCopyLightroom}
            className="gap-1.5"
          >
            {copiedLr ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>{uk.common.copied}</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>{uk.proofing.copyLightroom}</span>
              </>
            )}
          </Button>

          <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-zinc-900 px-3 text-xs font-medium text-white hover:bg-zinc-800">
            <Upload className="h-3.5 w-3.5" />
            <span>{uk.proofing.uploadPreviews}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={isPending}
              onChange={handleMultiUpload}
              className="sr-only"
            />
          </label>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {favorites.length > 0 ? (
          <div className="rounded-lg border bg-emerald-50/70 p-3 text-xs">
            <p className="font-semibold text-emerald-900">
              Вибрано клієнтом для Lightroom ({favorites.length}):
            </p>
            <p className="mt-1 select-all font-mono text-emerald-800">
              {lightroomString}
            </p>
          </div>
        ) : null}

        {images.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {uk.proofing.noImages}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {images.map((img) => (
              <div
                key={img.id}
                className={cn(
                  "overflow-hidden rounded-lg border bg-card",
                  img.isFavorite && "ring-2 ring-rose-500"
                )}
              >
                <div className="relative aspect-square bg-zinc-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.previewUrl}
                    alt={img.filename}
                    className="h-full w-full object-cover"
                  />
                  {img.isFavorite ? (
                    <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-rose-500 text-white shadow">
                      <Heart className="h-3.5 w-3.5 fill-current" />
                    </span>
                  ) : null}
                </div>

                <div className="space-y-1 p-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate font-mono text-xs font-medium">
                      {img.filename}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 shrink-0 text-muted-foreground hover:text-destructive"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          await deleteProofingImageAction(img.id, shootId);
                        })
                      }
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                  {img.comment ? (
                    <p className="line-clamp-2 rounded bg-zinc-100 px-1.5 py-1 text-[11px] text-zinc-700">
                      {img.comment}
                    </p>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={handleAddSingleUrl}
          className="grid grid-cols-1 gap-2 rounded-lg border bg-zinc-50/70 p-3 sm:grid-cols-12 sm:items-end"
        >
          <div className="space-y-1 sm:col-span-3">
            <Label htmlFor="proof-fname" className="text-xs">
              Ім’я файлу (напр. IMG_4120)
            </Label>
            <Input
              id="proof-fname"
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              placeholder="IMG_4120"
              className="h-9 bg-background font-mono text-xs"
            />
          </div>
          <div className="space-y-1 sm:col-span-7">
            <Label htmlFor="proof-url" className="text-xs">
              Або пряме посилання на JPEG
            </Label>
            <Input
              id="proof-url"
              value={previewUrl}
              onChange={(e) => setPreviewUrl(e.target.value)}
              placeholder="https://..."
              className="h-9 bg-background"
            />
          </div>
          <div className="sm:col-span-2">
            <Button
              type="submit"
              size="sm"
              variant="secondary"
              className="h-9 w-full gap-1"
              disabled={isPending || !filename || !previewUrl}
            >
              <ImagePlus className="h-4 w-4" />
              <span>Додати</span>
            </Button>
          </div>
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
