"use client";

import { useState, useTransition } from "react";
import { Heart, MessageSquare, Send } from "lucide-react";
import { saveProofingFeedbackAction } from "@/app/actions/proofing";
import type { ProofingImageRow } from "@/components/shoots/shoot-proofing-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function ClientProofingGallery({
  clientToken,
  initialImages,
}: {
  clientToken: string;
  initialImages: ProofingImageRow[];
}) {
  const [images, setImages] = useState<ProofingImageRow[]>(initialImages);
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [draftComments, setDraftComments] = useState<Record<string, string>>(
    () =>
      Object.fromEntries(
        initialImages.map((i) => [i.id, i.comment ?? ""])
      )
  );
  const [isPending, startTransition] = useTransition();

  if (images.length === 0) return null;

  const favCount = images.filter((i) => i.isFavorite).length;
  const visible = onlyFavs ? images.filter((i) => i.isFavorite) : images;

  function toggleFavorite(img: ProofingImageRow) {
    const nextFav = !img.isFavorite;
    setImages((prev) =>
      prev.map((item) =>
        item.id === img.id ? { ...item, isFavorite: nextFav } : item
      )
    );

    startTransition(async () => {
      const res = await saveProofingFeedbackAction({
        clientToken,
        imageId: img.id,
        isFavorite: nextFav,
        comment: draftComments[img.id] ?? img.comment ?? undefined,
      });
      if (!res.ok) {
        setImages((prev) =>
          prev.map((item) =>
            item.id === img.id ? { ...item, isFavorite: img.isFavorite } : item
          )
        );
      }
    });
  }

  function saveComment(img: ProofingImageRow) {
    const commentText = (draftComments[img.id] ?? "").trim();
    setImages((prev) =>
      prev.map((item) =>
        item.id === img.id ? { ...item, comment: commentText || null } : item
      )
    );
    startTransition(async () => {
      await saveProofingFeedbackAction({
        clientToken,
        imageId: img.id,
        isFavorite: img.isFavorite,
        comment: commentText,
      });
    });
  }

  return (
    <Card className="shadow-sm">
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Heart className="h-4 w-4 text-rose-500" />
            <span>Відбір фотографій</span>
            <Badge variant="secondary" className="text-xs">
              Обрано: {favCount} з {images.length}
            </Badge>
          </CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Натисніть ❤️ на фото, які вам подобаються, та за потреби додайте коментар.
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          variant={onlyFavs ? "default" : "outline"}
          onClick={() => setOnlyFavs((v) => !v)}
          className="self-start text-xs"
        >
          {onlyFavs ? "Показати всі" : `Лише обрані (${favCount})`}
        </Button>
      </CardHeader>

      <CardContent>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {visible.map((img) => (
            <div
              key={img.id}
              className={cn(
                "overflow-hidden rounded-xl border bg-card transition-all",
                img.isFavorite && "ring-2 ring-rose-500"
              )}
            >
              <div className="relative aspect-[4/3] bg-zinc-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.previewUrl}
                  alt={img.filename}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => toggleFavorite(img)}
                  aria-label="Обрати фото"
                  className={cn(
                    "absolute right-2.5 top-2.5 flex h-10 w-10 items-center justify-center rounded-full shadow-md transition-transform active:scale-95",
                    img.isFavorite
                      ? "bg-rose-500 text-white"
                      : "bg-white/90 text-zinc-700 hover:bg-white"
                  )}
                >
                  <Heart
                    className={cn("h-5 w-5", img.isFavorite && "fill-current")}
                  />
                </button>
              </div>

              <div className="space-y-2 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-medium text-muted-foreground">
                    {img.filename}
                  </span>
                  {img.isFavorite ? (
                    <span className="text-xs font-medium text-rose-600">
                      Обрано
                    </span>
                  ) : null}
                </div>

                <div className="flex gap-1.5">
                  <div className="relative flex-1">
                    <MessageSquare className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={draftComments[img.id] ?? ""}
                      onChange={(e) =>
                        setDraftComments((prev) => ({
                          ...prev,
                          [img.id]: e.target.value,
                        }))
                      }
                      placeholder="Коментар до кадру..."
                      className="h-8 pl-8 text-xs"
                    />
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="secondary"
                    className="h-8 w-8 shrink-0"
                    disabled={isPending}
                    onClick={() => saveComment(img)}
                    title="Зберегти коментар"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
