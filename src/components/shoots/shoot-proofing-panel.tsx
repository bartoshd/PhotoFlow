"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  BookOpen,
  Check,
  Cloud,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FolderDown,
  Heart,
  ImagePlus,
  Lock,
  Printer,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  addProofingImagesAction,
  deleteProofingImageAction,
  importGoogleDriveProofingAction,
  updateShootGallerySettingsAction,
} from "@/app/actions/proofing";
import type { ProofingTag } from "@/components/magic/client-proofing-gallery";
import { CopyLinkButton } from "@/components/shared/copy-link-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  blobToDataUrl,
  compressImageToJpegBlob,
  stripFileExtension,
} from "@/lib/client-image-upload";
import { uk } from "@/lib/i18n/uk";
import { cn, compareFilenamesNatural, formatDateTimeUk } from "@/lib/utils";

export interface ProofingImageRow {
  id: string;
  filename: string;
  previewUrl: string;
  downloadUrl?: string | null;
  tags: string[];
  isFavorite: boolean;
  comment: string | null;
}

function resolveAdminThumbSrc(img: ProofingImageRow): string {
  if (img.previewUrl.includes("drive.google.com")) {
    return `/api/proofing/image?id=${encodeURIComponent(img.id)}`;
  }
  return img.previewUrl;
}

export function ShootProofingPanel({
  shootId,
  clientToken,
  images,
  initialAllowDownload = true,
  initialAllowDeleteTag = false,
  initialDriveUrl = null,
  initialArchiveUrl = null,
  initialGalleryPassword = null,
  selectionSubmittedAt = null,
}: {
  shootId: string;
  clientToken: string;
  images: ProofingImageRow[];
  initialAllowDownload?: boolean;
  initialAllowDeleteTag?: boolean;
  initialDriveUrl?: string | null;
  initialArchiveUrl?: string | null;
  initialGalleryPassword?: string | null;
  selectionSubmittedAt?: string | null;
}) {
  const [filename, setFilename] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [driveUrl, setDriveUrl] = useState(initialDriveUrl ?? "");
  const [archiveUrl, setArchiveUrl] = useState(initialArchiveUrl ?? "");
  const [galleryPassword, setGalleryPassword] = useState(
    initialGalleryPassword ?? ""
  );
  const [showPassword, setShowPassword] = useState(false);
  const [allowDownload, setAllowDownload] = useState(initialAllowDownload);
  const [allowDeleteTag, setAllowDeleteTag] = useState(initialAllowDeleteTag);
  const [filter, setFilter] = useState<
    "ALL" | "FAV" | "COMMENTS" | ProofingTag
  >("ALL");
  const [copiedScope, setCopiedScope] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [r2Configured, setR2Configured] = useState<boolean | null>(null);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    fetch("/api/proofing/r2-presign", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { configured?: boolean } | null) => {
        if (d) setR2Configured(Boolean(d.configured));
      })
      .catch(() => {});
  }, []);

  const orderedImages = useMemo(
    () =>
      [...images].sort((a, b) =>
        compareFilenamesNatural(a.filename, b.filename)
      ),
    [images]
  );

  const stats = useMemo(() => {
    const fav = orderedImages.filter((i) => i.isFavorite);
    const retouch = orderedImages.filter((i) => i.tags.includes("RETOUCH"));
    const print = orderedImages.filter((i) => i.tags.includes("PRINT"));
    const photobook = orderedImages.filter((i) => i.tags.includes("PHOTOBOOK"));
    const markedDelete = orderedImages.filter((i) => i.tags.includes("DELETE"));
    const comments = orderedImages.filter((i) => Boolean(i.comment?.trim()));
    return { fav, retouch, print, photobook, markedDelete, comments };
  }, [orderedImages]);

  const visibleImages = useMemo(() => {
    if (filter === "ALL") return orderedImages;
    if (filter === "FAV") return stats.fav;
    if (filter === "COMMENTS") return stats.comments;
    if (filter === "RETOUCH") return stats.retouch;
    if (filter === "PRINT") return stats.print;
    if (filter === "DELETE") return stats.markedDelete;
    return stats.photobook;
  }, [orderedImages, filter, stats]);

  async function copyCommentsReport() {
    if (stats.comments.length === 0) return;
    const str = stats.comments
      .map((i) => `${stripFileExtension(i.filename)}: ${i.comment?.trim() ?? ""}`)
      .join("\n");
    try {
      await navigator.clipboard.writeText(str);
      setCopiedScope("COMMENTS");
      setTimeout(() => setCopiedScope(null), 2200);
    } catch {
      window.prompt("Коментарі до кадрів:", str);
    }
  }

  async function copyLightroomList(scope: string, subset: ProofingImageRow[]) {
    const str = subset.map((i) => stripFileExtension(i.filename)).join(", ");
    if (!str) return;
    try {
      await navigator.clipboard.writeText(str);
      setCopiedScope(scope);
      setTimeout(() => setCopiedScope(null), 2200);
    } catch {
      window.prompt("Рядок для Lightroom / Total Commander:", str);
    }
  }

  async function handleMultiUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setError(null);
    setStatusNotice(null);

    const files = Array.from(fileList)
      .sort((a, b) => compareFilenamesNatural(a.name, b.name))
      .slice(0, r2Configured ? 60 : 20);
    try {
      setUploadProgress(`Стиснення ${files.length} фото...`);
      const compressed: { filename: string; blob: Blob }[] = [];
      for (const file of files) {
        const blob = await compressImageToJpegBlob(file);
        compressed.push({ filename: stripFileExtension(file.name), blob });
      }

      if (r2Configured) {
        setUploadProgress(`Отримання доступу до Cloudflare R2...`);
        const presignRes = await fetch("/api/proofing/r2-presign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            shootId,
            files: compressed.map((c) => ({
              filename: `${c.filename}.jpg`,
              contentType: "image/jpeg",
            })),
          }),
        });

        if (presignRes.ok) {
          const data = (await presignRes.json()) as {
            configured: boolean;
            uploads: {
              uploadUrl: string;
              publicUrl: string;
              key: string;
              originalFilename: string;
            }[];
          };

          if (data.configured && data.uploads.length === compressed.length) {
            const itemsToSave = new Array<{
              filename: string;
              previewUrl: string;
              downloadUrl: string;
              storageKey: string;
            }>(compressed.length);

            for (let i = 0; i < compressed.length; i += 4) {
              const batchIdx = [i, i + 1, i + 2, i + 3].filter(
                (idx) => idx < compressed.length
              );
              await Promise.all(
                batchIdx.map(async (idx) => {
                  const target = data.uploads[idx];
                  const item = compressed[idx];
                  const putRes = await fetch(target.uploadUrl, {
                    method: "PUT",
                    headers: { "Content-Type": "image/jpeg" },
                    body: item.blob,
                  });
                  if (!putRes.ok) {
                    throw new Error("Помилка завантаження у Cloudflare R2");
                  }
                  itemsToSave[idx] = {
                    filename: item.filename,
                    previewUrl: target.publicUrl,
                    downloadUrl: target.publicUrl,
                    storageKey: target.key,
                  };
                })
              );
              setUploadProgress(
                `Завантажено в R2: ${Math.min(i + 4, compressed.length)} / ${compressed.length}`
              );
            }

            startTransition(async () => {
              const res = await addProofingImagesAction(shootId, itemsToSave);
              if (!res.ok) setError(res.error);
              else setStatusNotice(`Завантажено в R2: ${itemsToSave.length} фото.`);
              setUploadProgress(null);
            });
            return;
          }
        }
      }

      // Fallback: inline compressed JPEGs in chunks of 5
      const prepared = await Promise.all(
        compressed.map(async (c) => ({
          filename: c.filename,
          previewUrl: await blobToDataUrl(c.blob),
        }))
      );

      startTransition(async () => {
        for (let i = 0; i < prepared.length; i += 5) {
          const chunk = prepared.slice(i, i + 5);
          const res = await addProofingImagesAction(shootId, chunk);
          if (!res.ok) {
            setError(res.error);
            break;
          }
        }
        setUploadProgress(null);
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Не вдалося обробити зображення"
      );
      setUploadProgress(null);
    } finally {
      e.target.value = "";
    }
  }

  function handleDriveImport() {
    setError(null);
    setStatusNotice(null);
    startTransition(async () => {
      const res = await importGoogleDriveProofingAction(shootId, driveUrl);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setStatusNotice(
        `Знайдено ${res.data?.totalFound ?? 0} фото на Google Drive, додано нових: ${res.data?.added ?? 0}.`
      );
    });
  }

  function handleSaveGallerySettings() {
    setError(null);
    setStatusNotice(null);
    startTransition(async () => {
      const res = await updateShootGallerySettingsAction(shootId, {
        allowGalleryDownload: allowDownload,
        allowDeleteTag,
        galleryDriveUrl: driveUrl,
        galleryArchiveUrl: archiveUrl,
        galleryPassword,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setStatusNotice("Налаштування галереї збережено.");
    });
  }

  function handleAddSingleUrl(e: React.FormEvent) {
    e.preventDefault();
    if (!filename.trim() || !previewUrl.trim()) return;
    setError(null);
    startTransition(async () => {
      const res = await addProofingImagesAction(shootId, [
        { filename: stripFileExtension(filename.trim()), previewUrl: previewUrl.trim() },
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
          <CardTitle className="flex flex-wrap items-center gap-2 text-base">
            <Heart className="h-4 w-4 text-rose-500" />
            <span>{uk.proofing.title}</span>
            {images.length > 0 ? (
              <Badge variant="secondary" className="text-xs">
                {images.length} фото · {stats.fav.length} ❤️
              </Badge>
            ) : null}
            {r2Configured ? (
              <Badge variant="outline" className="gap-1 text-[10px] text-emerald-700 dark:text-emerald-400">
                <Cloud className="h-3 w-3" />
                Cloudflare R2 ✓
              </Badge>
            ) : null}
            {galleryPassword.trim() ? (
              <Badge variant="outline" className="gap-1 border-[var(--brand-orange-text)]/40 text-[10px] text-[var(--brand-orange-text)]">
                <Lock className="h-3 w-3" />
                Захищено паролем
              </Badge>
            ) : null}
          </CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">
            3D/Parallax Masonry-галерея з тегами (Ретуш / Друк / Фотокнига), Google Drive та ZIP-архівом
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CopyLinkButton
            path={`/s/gallery/${clientToken}`}
            label="Лінк на 3D-галерею"
          />
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link href={`/s/gallery/${clientToken}`} target="_blank">
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{uk.common.open}</span>
            </Link>
          </Button>
          <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90">
            <Upload className="h-3.5 w-3.5" />
            <span>{uploadProgress || uk.proofing.uploadPreviews}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={isPending || Boolean(uploadProgress)}
              onChange={handleMultiUpload}
              className="sr-only"
            />
          </label>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {selectionSubmittedAt ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border border-emerald-500/40 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
            <span>
              ✅ Клієнт підтвердив фінальний відбір:{" "}
              <strong>{formatDateTimeUk(selectionSubmittedAt)}</strong>
            </span>
          </div>
        ) : null}

        {/* Google Drive Import & Download Settings */}
        <div className="space-y-3 border bg-muted/40 p-3.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
            <div className="space-y-1 sm:col-span-8">
              <Label htmlFor="drive-folder-url" className="text-xs">
                Папка Google Drive (доступ «Усі, хто має посилання — Переглядач»)
              </Label>
              <Input
                id="drive-folder-url"
                value={driveUrl}
                onChange={(e) => setDriveUrl(e.target.value)}
                placeholder="https://drive.google.com/drive/folders/..."
                className="h-9 bg-background text-xs"
              />
            </div>
            <div className="sm:col-span-4">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isPending || !driveUrl.trim()}
                onClick={handleDriveImport}
                className="h-9 w-full gap-1.5 text-xs"
              >
                <FolderDown className="h-3.5 w-3.5" />
                <span>Імпортувати фото з Drive</span>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
            <div className="space-y-1 sm:col-span-6">
              <Label htmlFor="archive-url" className="text-xs">
                Опціональне посилання на готовий ZIP-архів оригіналів
              </Label>
              <Input
                id="archive-url"
                value={archiveUrl}
                onChange={(e) => setArchiveUrl(e.target.value)}
                placeholder="https://drive.google.com/file/d/... або R2 URL"
                className="h-9 bg-background text-xs"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-4">
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={allowDownload}
                  onChange={(e) => setAllowDownload(e.target.checked)}
                  className="h-4 w-4"
                />
                <span>Дозволити клієнту скачування (ZIP, Drive, фото)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={allowDeleteTag}
                  onChange={(e) => setAllowDeleteTag(e.target.checked)}
                  className="h-4 w-4"
                />
                <span>Дозволити клієнту тег «Видалити»</span>
              </label>
            </div>
            <div className="sm:col-span-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={isPending}
                onClick={handleSaveGallerySettings}
                className="h-9 w-full text-xs"
              >
                Зберегти
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 border-t pt-3 sm:grid-cols-12 sm:items-end">
            <div className="space-y-1 sm:col-span-6">
              <Label htmlFor="gallery-password" className="flex items-center gap-1.5 text-xs">
                <Lock className="h-3 w-3 text-muted-foreground" />
                <span>Пароль до публічної галереї (опціонально)</span>
              </Label>
              <div className="relative">
                <Input
                  id="gallery-password"
                  type={showPassword ? "text" : "password"}
                  value={galleryPassword}
                  onChange={(e) => setGalleryPassword(e.target.value)}
                  placeholder="Залиште порожнім, щоб галерея була без пароля"
                  className="h-9 bg-background pr-9 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? "Сховати" : "Показати"}
                >
                  {showPassword ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 sm:col-span-6">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const pin = String(Math.floor(1000 + Math.random() * 9000));
                  setGalleryPassword(pin);
                  setShowPassword(true);
                }}
                className="h-9 text-xs"
              >
                Згенерувати PIN
              </Button>
              {galleryPassword ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setGalleryPassword("")}
                  className="h-9 text-xs text-muted-foreground hover:text-destructive"
                >
                  Зняти пароль
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={isPending}
                onClick={handleSaveGallerySettings}
                className="h-9 text-xs"
              >
                Зберегти пароль
              </Button>
            </div>
          </div>
        </div>

        {/* Lightroom / Tag Copy Bar */}
        {images.length > 0 ? (
          <div className="space-y-2 border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ["ALL", `Усі (${images.length})`],
                    ["FAV", `❤️ Обране (${stats.fav.length})`],
                    ["RETOUCH", `✨ Ретуш (${stats.retouch.length})`],
                    ["PRINT", `🖨 Друк (${stats.print.length})`],
                    ["PHOTOBOOK", `📖 Фотокнига (${stats.photobook.length})`],
                    ["DELETE", `🗑 Видалити (${stats.markedDelete.length})`],
                    ["COMMENTS", `💬 Коментарі (${stats.comments.length})`],
                  ] as const
                ).map(([key, label]) => (
                  <Button
                    key={key}
                    type="button"
                    size="sm"
                    variant={filter === key ? "default" : "outline"}
                    onClick={() => setFilter(key)}
                    className="h-7 text-[11px]"
                  >
                    {label}
                  </Button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ["FAV", "Обране", stats.fav],
                    ["RETOUCH", "Ретуш", stats.retouch],
                    ["PRINT", "Друк", stats.print],
                    ["PHOTOBOOK", "Фотокнига", stats.photobook],
                    ["DELETE", "Видалити", stats.markedDelete],
                  ] as const
                ).map(([scope, label, subset]) =>
                  subset.length > 0 ? (
                    <Button
                      key={scope}
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void copyLightroomList(scope, subset)}
                      className="h-7 gap-1 text-[11px]"
                    >
                      {copiedScope === scope ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>
                        LR {label} ({subset.length})
                      </span>
                    </Button>
                  ) : null
                )}
                {stats.comments.length > 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void copyCommentsReport()}
                    className="h-7 gap-1 text-[11px]"
                  >
                    {copiedScope === "COMMENTS" ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>Коментарі ({stats.comments.length})</span>
                  </Button>
                ) : null}
              </div>
            </div>

            {stats.comments.length > 0 ? (
              <details
                open={filter === "COMMENTS"}
                className="border-t pt-2 text-xs"
              >
                <summary className="cursor-pointer select-none font-medium text-muted-foreground hover:text-foreground">
                  💬 Зібрані коментарі клієнта ({stats.comments.length}) — збережено в базі
                </summary>
                <div className="mt-2 max-h-60 divide-y overflow-y-auto border bg-muted/30">
                  {stats.comments.map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-1.5"
                    >
                      <span className="font-mono font-medium text-foreground">
                        {c.filename}
                      </span>
                      <span className="flex-1 text-foreground">
                        {c.comment}
                      </span>
                    </div>
                  ))}
                </div>
              </details>
            ) : null}
          </div>
        ) : null}

        {statusNotice ? (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {statusNotice}
          </p>
        ) : null}

        {visibleImages.length === 0 ? (
          <p className="text-sm text-muted-foreground">{uk.proofing.noImages}</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {visibleImages.map((img) => (
              <div
                key={img.id}
                className={cn(
                  "overflow-hidden border bg-card",
                  (img.isFavorite || img.tags.length > 0) &&
                    "ring-1 ring-[var(--brand-orange-text)]"
                )}
              >
                <div className="relative aspect-square bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={resolveAdminThumbSrc(img)}
                    alt={img.filename}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  {img.isFavorite ? (
                    <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center bg-rose-600 text-white shadow">
                      <Heart className="h-3.5 w-3.5 fill-current" />
                    </span>
                  ) : null}
                  {img.tags.length > 0 ? (
                    <div className="absolute bottom-1.5 left-1.5 flex flex-wrap gap-1">
                      {img.tags.includes("RETOUCH") ? (
                        <span className="inline-flex items-center gap-0.5 border border-[var(--brand-orange-text)]/40 bg-secondary px-1.5 py-0.5 text-[9px] font-semibold text-[var(--brand-orange-text)]">
                          <Sparkles className="h-2.5 w-2.5" />
                          Ретуш
                        </span>
                      ) : null}
                      {img.tags.includes("PRINT") ? (
                        <span className="inline-flex items-center gap-0.5 bg-emerald-600 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                          <Printer className="h-2.5 w-2.5" />
                          Друк
                        </span>
                      ) : null}
                      {img.tags.includes("PHOTOBOOK") ? (
                        <span className="inline-flex items-center gap-0.5 bg-amber-400 px-1.5 py-0.5 text-[9px] font-semibold text-[#1F1A17]">
                          <BookOpen className="h-2.5 w-2.5" />
                          Книга
                        </span>
                      ) : null}
                      {img.tags.includes("DELETE") ? (
                        <span className="inline-flex items-center gap-0.5 bg-rose-600 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                          <Trash2 className="h-2.5 w-2.5" />
                          Видалити
                        </span>
                      ) : null}
                    </div>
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
                    <p className="line-clamp-2 bg-muted/60 px-1.5 py-1 text-[11px] text-foreground">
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
          className="grid grid-cols-1 gap-2 border bg-muted/40 p-3 sm:grid-cols-12 sm:items-end"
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
