"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import JSZip from "jszip";
import {
  Archive,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FolderOpen,
  Heart,
  Maximize2,
  MessageSquare,
  Printer,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  saveProofingFeedbackAction,
  submitProofingSelectionAction,
} from "@/app/actions/proofing";
import { MasonryGrid } from "@/components/shared/masonry-grid";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn, compareFilenamesNatural } from "@/lib/utils";

export type ProofingTag = "RETOUCH" | "PRINT" | "PHOTOBOOK" | "DELETE";

export interface GalleryImageItem {
  id: string;
  filename: string;
  previewUrl: string;
  downloadUrl?: string | null;
  tags: string[];
  isFavorite: boolean;
  comment: string | null;
}

const TAG_META: {
  key: ProofingTag;
  label: string;
  icon: typeof Sparkles;
  activeClass: string;
}[] = [
  {
    key: "RETOUCH",
    label: "Ретуш",
    icon: Sparkles,
    activeClass: "border-[#FF6600] bg-[#FF6600] text-[#1F1A17]",
  },
  {
    key: "PRINT",
    label: "Друк",
    icon: Printer,
    activeClass:
      "border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-[#171310]",
  },
  {
    key: "PHOTOBOOK",
    label: "Фотокнига",
    icon: BookOpen,
    activeClass:
      "border-amber-600 bg-amber-500 text-[#1F1A17] dark:border-amber-400 dark:bg-amber-400",
  },
  {
    key: "DELETE",
    label: "Видалити",
    icon: Trash2,
    activeClass:
      "border-rose-700 bg-rose-600 text-white dark:border-rose-500 dark:bg-rose-600",
  },
];

function resolveDisplaySrc(img: GalleryImageItem, clientToken: string): string {
  if (img.previewUrl.includes("drive.google.com")) {
    return `/api/proofing/image?id=${encodeURIComponent(img.id)}&token=${encodeURIComponent(clientToken)}`;
  }
  return img.previewUrl;
}

function resolveDownloadSrc(img: GalleryImageItem, clientToken: string): string {
  return `/api/proofing/image?id=${encodeURIComponent(img.id)}&token=${encodeURIComponent(clientToken)}&download=1`;
}

export function ClientProofingGallery({
  clientToken,
  shootTitle,
  shootDateLabel,
  locationName,
  initialImages,
  allowDownload = true,
  allowDeleteTag = false,
  galleryDriveUrl = null,
  galleryArchiveUrl = null,
  initialSubmittedAt = null,
  showFullGalleryLink = false,
}: {
  clientToken: string;
  shootTitle: string;
  shootDateLabel?: string;
  locationName?: string | null;
  initialImages: GalleryImageItem[];
  allowDownload?: boolean;
  allowDeleteTag?: boolean;
  galleryDriveUrl?: string | null;
  galleryArchiveUrl?: string | null;
  initialSubmittedAt?: string | null;
  showFullGalleryLink?: boolean;
}) {
  const [images, setImages] = useState<GalleryImageItem[]>(initialImages);
  const [filter, setFilter] = useState<"ALL" | "FAV" | ProofingTag>("ALL");
  const [draftComments, setDraftComments] = useState<Record<string, string>>(
    () =>
      Object.fromEntries(initialImages.map((i) => [i.id, i.comment ?? ""]))
  );
  const [lightboxId, setLightboxId] = useState<string | null>(null);
  const [submittedAt, setSubmittedAt] = useState<string | null>(
    initialSubmittedAt
  );
  const [zipProgress, setZipProgress] = useState<{
    done: number;
    total: number;
    label: string;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // 3D pointer tilt & scroll parallax state for hero showcase
  const heroRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [scrollOffset, setScrollOffset] = useState(0);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        setScrollOffset(Math.min(60, window.scrollY * 0.16));
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const availableTags = useMemo(
    () => TAG_META.filter((t) => allowDeleteTag || t.key !== "DELETE"),
    [allowDeleteTag]
  );

  const orderedImages = useMemo(
    () =>
      [...images].sort((a, b) =>
        compareFilenamesNatural(a.filename, b.filename)
      ),
    [images]
  );

  const counts = useMemo(() => {
    return {
      all: orderedImages.length,
      fav: orderedImages.filter((i) => i.isFavorite).length,
      RETOUCH: orderedImages.filter((i) => i.tags.includes("RETOUCH")).length,
      PRINT: orderedImages.filter((i) => i.tags.includes("PRINT")).length,
      PHOTOBOOK: orderedImages.filter((i) => i.tags.includes("PHOTOBOOK")).length,
      DELETE: orderedImages.filter((i) => i.tags.includes("DELETE")).length,
    };
  }, [orderedImages]);

  const visible = useMemo(() => {
    if (filter === "ALL") return orderedImages;
    if (filter === "FAV") return orderedImages.filter((i) => i.isFavorite);
    return orderedImages.filter((i) => i.tags.includes(filter));
  }, [orderedImages, filter]);

  const lightboxIndex = useMemo(
    () => visible.findIndex((i) => i.id === lightboxId),
    [visible, lightboxId]
  );
  const lightboxImage = lightboxIndex >= 0 ? visible[lightboxIndex] : null;

  useEffect(() => {
    if (!lightboxId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxId(null);
      } else if (e.key === "ArrowRight" && visible.length > 1) {
        const nextIdx = (lightboxIndex + 1) % visible.length;
        setLightboxId(visible[nextIdx].id);
      } else if (e.key === "ArrowLeft" && visible.length > 1) {
        const prevIdx = (lightboxIndex - 1 + visible.length) % visible.length;
        setLightboxId(visible[prevIdx].id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxId, lightboxIndex, visible]);

  if (orderedImages.length === 0) return null;

  const heroFrames = orderedImages.slice(0, 3);
  const selectedImages = orderedImages.filter(
    (i) => i.isFavorite || i.tags.some((t) => t !== "DELETE")
  );
  const hasAnyFeedback = orderedImages.some(
    (i) => i.isFavorite || i.tags.length > 0 || Boolean(i.comment?.trim())
  );

  function persistFeedback(
    img: GalleryImageItem,
    nextFav: boolean,
    nextTags: string[],
    nextComment?: string
  ) {
    const prevImages = images;
    setImages((prev) =>
      prev.map((item) =>
        item.id === img.id
          ? {
              ...item,
              isFavorite: nextFav,
              tags: nextTags,
              comment:
                nextComment !== undefined ? nextComment || null : item.comment,
            }
          : item
      )
    );

    startTransition(async () => {
      const res = await saveProofingFeedbackAction({
        clientToken,
        imageId: img.id,
        isFavorite: nextFav,
        tags: nextTags.filter(
          (t): t is ProofingTag =>
            t === "RETOUCH" ||
            t === "PRINT" ||
            t === "PHOTOBOOK" ||
            t === "DELETE"
        ),
        comment:
          nextComment !== undefined
            ? nextComment
            : (draftComments[img.id] ?? img.comment ?? undefined),
      });
      if (!res.ok) {
        setImages(prevImages);
      }
    });
  }

  function toggleFavorite(img: GalleryImageItem) {
    persistFeedback(img, !img.isFavorite, img.tags);
  }

  function toggleTag(img: GalleryImageItem, tag: ProofingTag) {
    const has = img.tags.includes(tag);
    const nextTags = has
      ? img.tags.filter((t) => t !== tag)
      : [...img.tags, tag];
    persistFeedback(img, img.isFavorite, nextTags);
  }

  function saveComment(img: GalleryImageItem) {
    const commentText = (draftComments[img.id] ?? "").trim();
    persistFeedback(img, img.isFavorite, img.tags, commentText);
  }

  async function handleDownloadZip(subset: GalleryImageItem[], suffix: string) {
    if (subset.length === 0 || zipProgress) return;
    setNotice(null);
    setZipProgress({
      done: 0,
      total: subset.length,
      label: `Підготовка архіву (${subset.length} фото)...`,
    });

    try {
      const zip = new JSZip();
      const folderName =
        shootTitle.replace(/[^\p{L}\p{N}_ -]+/gu, "").trim() || "BARTOSH-Gallery";
      const folder = zip.folder(folderName) ?? zip;

      let completed = 0;
      const concurrency = 4;

      for (let i = 0; i < subset.length; i += concurrency) {
        const chunk = subset.slice(i, i + concurrency);
        await Promise.all(
          chunk.map(async (img, offset) => {
            try {
              const res = await fetch(resolveDownloadSrc(img, clientToken));
              if (!res.ok) return;
              const contentType = res.headers.get("content-type") || "image/jpeg";
              const ext = contentType.includes("png")
                ? "png"
                : contentType.includes("webp")
                  ? "webp"
                  : "jpg";
              const blob = await res.blob();
              const safeFilename = `${img.filename.replace(/[^\p{L}\p{N}._-]+/gu, "_") || `photo_${i + offset + 1}`}.${ext}`;
              folder.file(safeFilename, blob);
            } finally {
              completed += 1;
              setZipProgress({
                done: completed,
                total: subset.length,
                label: `Завантаження кадрів: ${completed} / ${subset.length}`,
              });
            }
          })
        );
      }

      setZipProgress({
        done: subset.length,
        total: subset.length,
        label: "Формування ZIP-архіву...",
      });

      const archiveBlob = await zip.generateAsync({ type: "blob" });
      const blobUrl = URL.createObjectURL(archiveBlob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `${folderName}-${suffix}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    } catch {
      setNotice(
        "Не вдалося сформувати ZIP-архів. Спробуйте завантажити фото напряму з Google Drive."
      );
    } finally {
      setZipProgress(null);
    }
  }

  function handleFinalizeSelection() {
    setNotice(null);
    startTransition(async () => {
      const res = await submitProofingSelectionAction(clientToken);
      if (!res.ok) {
        setNotice(res.error);
        return;
      }
      setSubmittedAt(new Date().toISOString());
    });
  }

  return (
    <div className="space-y-6">
      {/* 3D & Parallax Editorial Hero Showcase */}
      <section
        ref={heroRef}
        onMouseMove={(e) => {
          const rect = heroRef.current?.getBoundingClientRect();
          if (!rect) return;
          const nx = (e.clientX - rect.left) / rect.width - 0.5;
          const ny = (e.clientY - rect.top) / rect.height - 0.5;
          setTilt({ rx: -ny * 7, ry: nx * 9 });
        }}
        onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
        className="relative overflow-hidden border bg-card p-5 sm:p-8"
        style={{ perspective: "1200px" }}
      >
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 bg-[#FF6600]/10 blur-3xl transition-transform duration-300"
          style={{
            transform: `translate3d(${tilt.ry * 2}px, ${scrollOffset * 0.4}px, 0)`,
          }}
        />

        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-[#FF6600] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.26em] text-[#1F1A17]">
                Gallery Showcase
              </span>
              <span className="text-xs text-muted-foreground">
                {images.length} кадрів
                {shootDateLabel ? ` · ${shootDateLabel}` : ""}
                {locationName ? ` · ${locationName}` : ""}
              </span>
            </div>

            <h2 className="text-3xl font-light leading-[1.05] tracking-tight sm:text-4xl">
              {shootTitle}
            </h2>

            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
              Обирайте кадри для <strong>Ретуші</strong>, <strong>Друку</strong>{" "}
              або <strong>Фотокниги</strong>
              {allowDownload
                ? ", залишайте коментарі та завантажуйте фото окремо або одним повним архівом."
                : " та залишайте коментарі для фотографа."}
            </p>

            {/* Primary Download & Action Bar */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {allowDownload ? (
                <Button
                  type="button"
                  size="sm"
                  variant="accent"
                  disabled={Boolean(zipProgress)}
                  onClick={() => void handleDownloadZip(orderedImages, "all")}
                  className="gap-2 font-medium"
                >
                  <Archive className="h-4 w-4" />
                  <span>Завантажити весь архів (.zip)</span>
                </Button>
              ) : null}

              {allowDownload && selectedImages.length > 0 ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={Boolean(zipProgress)}
                  onClick={() =>
                    void handleDownloadZip(selectedImages, "selected")
                  }
                  className="gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Обрані (.zip · {selectedImages.length})</span>
                </Button>
              ) : null}

              {allowDownload && galleryArchiveUrl ? (
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="gap-1.5"
                >
                  <a href={galleryArchiveUrl} target="_blank" rel="noreferrer">
                    <Archive className="h-3.5 w-3.5" />
                    <span>Повний архів (посилання)</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </Button>
              ) : null}

              {allowDownload && galleryDriveUrl ? (
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="gap-1.5"
                >
                  <a href={galleryDriveUrl} target="_blank" rel="noreferrer">
                    <FolderOpen className="h-3.5 w-3.5" />
                    <span>Папка Google Drive</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </Button>
              ) : null}

              {showFullGalleryLink ? (
                <Button asChild size="sm" variant="secondary" className="gap-1.5">
                  <Link href={`/s/gallery/${clientToken}`}>
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>Повноекранна галерея</span>
                  </Link>
                </Button>
              ) : null}
            </div>

            {zipProgress ? (
              <div className="space-y-1.5 border bg-muted/40 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">{zipProgress.label}</span>
                  <span className="font-mono text-muted-foreground">
                    {Math.round(
                      (zipProgress.done / Math.max(1, zipProgress.total)) * 100
                    )}
                    %
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden bg-muted">
                  <div
                    className="h-full bg-[#FF6600] transition-all duration-200"
                    style={{
                      width: `${Math.round((zipProgress.done / Math.max(1, zipProgress.total)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ) : null}
          </div>

          {/* 3D Layered Parallax Stack */}
          <div className="relative h-64 sm:h-72 lg:col-span-5">
            <div
              className="relative h-full w-full transition-transform duration-200 ease-out"
              style={{
                transformStyle: "preserve-3d",
                transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              }}
            >
              {heroFrames[2] ? (
                <div
                  className="absolute right-2 top-3 h-48 w-40 overflow-hidden border bg-muted shadow-md sm:h-56 sm:w-48"
                  style={{
                    transform: `translate3d(${tilt.ry * -0.8}px, ${-scrollOffset * 0.35}px, -40px) rotate(4deg)`,
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={resolveDisplaySrc(heroFrames[2], clientToken)}
                    alt={heroFrames[2].filename}
                    className="h-full w-full object-cover opacity-85"
                  />
                </div>
              ) : null}

              {heroFrames[1] ? (
                <div
                  className="absolute left-3 bottom-2 h-48 w-40 overflow-hidden border bg-muted shadow-lg sm:h-56 sm:w-48"
                  style={{
                    transform: `translate3d(${tilt.ry * 0.6}px, ${scrollOffset * 0.25}px, 10px) rotate(-3deg)`,
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={resolveDisplaySrc(heroFrames[1], clientToken)}
                    alt={heroFrames[1].filename}
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : null}

              {heroFrames[0] ? (
                <button
                  type="button"
                  onClick={() => setLightboxId(heroFrames[0].id)}
                  className="group absolute left-1/2 top-1/2 h-56 w-48 -translate-x-1/2 -translate-y-1/2 overflow-hidden border-2 border-[#FF6600]/80 bg-card shadow-2xl sm:h-64 sm:w-56"
                  style={{
                    transform: `translate3d(calc(-50% + ${tilt.ry * 1.4}px), calc(-50% - ${scrollOffset * 0.2}px), 45px)`,
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={resolveDisplaySrc(heroFrames[0], clientToken)}
                    alt={heroFrames[0].filename}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute bottom-2 right-2 bg-[#171310]/80 px-2 py-0.5 font-mono text-[10px] text-[#FAF8F5]">
                    {heroFrames[0].filename}
                  </span>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* Filter & Tag Counters Bar */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={filter === "ALL" ? "default" : "outline"}
              onClick={() => setFilter("ALL")}
              className="h-8 text-xs"
            >
              Усі ({counts.all})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={filter === "FAV" ? "default" : "outline"}
              onClick={() => setFilter("FAV")}
              className="h-8 gap-1 text-xs"
            >
              <Heart className="h-3.5 w-3.5" />
              <span>Обране ({counts.fav})</span>
            </Button>
            {availableTags.map((t) => {
              const Icon = t.icon;
              return (
                <Button
                  key={t.key}
                  type="button"
                  size="sm"
                  variant={filter === t.key ? "default" : "outline"}
                  onClick={() => setFilter(t.key)}
                  className="h-8 gap-1 text-xs"
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>
                    {t.label} ({counts[t.key]})
                  </span>
                </Button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {submittedAt ? (
              <Badge
                variant="outline"
                className="gap-1.5 border-emerald-500/60 bg-emerald-50 px-3 py-1 text-xs text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Відбір надіслано фотографу</span>
              </Badge>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant={hasAnyFeedback ? "accent" : "outline"}
              disabled={isPending || !hasAnyFeedback}
              onClick={handleFinalizeSelection}
              className="h-8 gap-1.5 text-xs font-medium"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>
                {submittedAt
                  ? "Оновити фінальний відбір"
                  : "Завершити відбір і надіслати"}
              </span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {notice ? (
        <p className="border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {notice}
        </p>
      ) : null}

      {/* Masonry Grid */}
      {visible.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            За цим фільтром кадрів поки немає.
          </CardContent>
        </Card>
      ) : (
        <MasonryGrid
          items={visible}
          getKey={(img) => img.id}
          renderItem={(img) => {
            const isDeleteMarked =
              allowDeleteTag && img.tags.includes("DELETE");
            const visibleTags = allowDeleteTag
              ? img.tags
              : img.tags.filter((t) => t !== "DELETE");
            const isSelected =
              img.isFavorite || img.tags.some((t) => t !== "DELETE");
            return (
              <article
                className={cn(
                  "group overflow-hidden border bg-card transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg",
                  isDeleteMarked
                    ? "border-rose-500/80 opacity-75"
                    : isSelected && "border-[#FF6600]"
                )}
              >
                <div className="relative overflow-hidden bg-muted">
                  <button
                    type="button"
                    onClick={() => setLightboxId(img.id)}
                    className="block w-full text-left"
                    aria-label={`Відкрити ${img.filename}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={resolveDisplaySrc(img, clientToken)}
                      alt={img.filename}
                      loading="lazy"
                      className="h-auto w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  </button>

                  {/* Top overlay controls */}
                  <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
                    {allowDownload ? (
                      <a
                        href={resolveDownloadSrc(img, clientToken)}
                        download
                        title="Завантажити фото"
                        className="flex h-9 w-9 items-center justify-center border bg-card/90 text-foreground backdrop-blur transition-colors hover:bg-[#FF6600] hover:text-[#1F1A17]"
                      >
                        <Download className="h-4 w-4" />
                      </a>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => setLightboxId(img.id)}
                      title="Збільшити"
                      className="flex h-9 w-9 items-center justify-center border bg-card/90 text-foreground backdrop-blur transition-colors hover:bg-muted"
                    >
                      <Maximize2 className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => toggleFavorite(img)}
                      aria-label="Обране"
                      className={cn(
                        "flex h-9 w-9 items-center justify-center border shadow-xs transition-transform active:scale-95",
                        img.isFavorite
                          ? "border-rose-600 bg-rose-600 text-white"
                          : "bg-card/90 text-foreground backdrop-blur hover:bg-card"
                      )}
                    >
                      <Heart
                        className={cn(
                          "h-4 w-4",
                          img.isFavorite && "fill-current"
                        )}
                      />
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-xs font-medium text-muted-foreground">
                      {img.filename}
                    </span>
                    {visibleTags.length > 0 ? (
                      <span className="text-[11px] font-medium text-[#A84300] dark:text-[#FF7A1F]">
                        {visibleTags.length} тег(и)
                      </span>
                    ) : null}
                  </div>

                  {/* Selection Purpose Tags */}
                  <div className="flex flex-wrap gap-1.5">
                    {availableTags.map((t) => {
                      const Icon = t.icon;
                      const active = img.tags.includes(t.key);
                      return (
                        <button
                          key={t.key}
                          type="button"
                          disabled={isPending}
                          onClick={() => toggleTag(img, t.key)}
                          className={cn(
                            "inline-flex items-center gap-1 border px-2 py-1 text-[11px] font-medium transition-colors",
                            active
                              ? t.activeClass
                              : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                          )}
                        >
                          <Icon className="h-3 w-3" />
                          <span>{t.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Comment Input */}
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
              </article>
            );
          }}
        />
      )}

      {/* Fullscreen Lightbox */}
      {lightboxImage ? (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#171310]/95 text-[#F5F1EC] backdrop-blur-sm"
          onClick={() => setLightboxId(null)}
        >
          <div
            className="flex items-center justify-between border-b border-[#3A332D] px-4 py-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs text-[#B5ACA4]">
                {lightboxIndex + 1} / {visible.length}
              </span>
              <span className="font-mono text-sm font-medium">
                {lightboxImage.filename}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {allowDownload ? (
                <a
                  href={resolveDownloadSrc(lightboxImage, clientToken)}
                  download
                  className="inline-flex h-8 items-center gap-1.5 border border-[#3A332D] bg-[#221D19] px-3 text-xs font-medium text-[#F5F1EC] hover:border-[#FF6600]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Завантажити</span>
                </a>
              ) : null}
              <button
                type="button"
                onClick={() => setLightboxId(null)}
                className="flex h-8 w-8 items-center justify-center border border-[#3A332D] bg-[#221D19] hover:border-[#FF6600]"
                aria-label="Закрити"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="relative flex flex-1 items-center justify-center overflow-hidden p-4">
            {visible.length > 1 ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const prevIdx =
                    (lightboxIndex - 1 + visible.length) % visible.length;
                  setLightboxId(visible[prevIdx].id);
                }}
                className="absolute left-3 z-10 flex h-10 w-10 items-center justify-center border border-[#3A332D] bg-[#221D19]/90 hover:border-[#FF6600]"
                aria-label="Попереднє фото"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            ) : null}

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resolveDisplaySrc(lightboxImage, clientToken)}
              alt={lightboxImage.filename}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[72vh] max-w-full object-contain shadow-2xl"
            />

            {visible.length > 1 ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const nextIdx = (lightboxIndex + 1) % visible.length;
                  setLightboxId(visible[nextIdx].id);
                }}
                className="absolute right-3 z-10 flex h-10 w-10 items-center justify-center border border-[#3A332D] bg-[#221D19]/90 hover:border-[#FF6600]"
                aria-label="Наступне фото"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            ) : null}
          </div>

          <div
            className="border-t border-[#3A332D] bg-[#221D19] px-4 py-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto flex max-w-3xl flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => toggleFavorite(lightboxImage)}
                  className={cn(
                    "inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium",
                    lightboxImage.isFavorite
                      ? "border-rose-500 bg-rose-600 text-white"
                      : "border-[#3A332D] bg-[#171310] text-[#F5F1EC]"
                  )}
                >
                  <Heart
                    className={cn(
                      "h-3.5 w-3.5",
                      lightboxImage.isFavorite && "fill-current"
                    )}
                  />
                  <span>Обране</span>
                </button>
                {availableTags.map((t) => {
                  const Icon = t.icon;
                  const active = lightboxImage.tags.includes(t.key);
                  return (
                    <button
                      key={t.key}
                      type="button"
                      disabled={isPending}
                      onClick={() => toggleTag(lightboxImage, t.key)}
                      className={cn(
                        "inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium",
                        active
                          ? t.activeClass
                          : "border-[#3A332D] bg-[#171310] text-[#F5F1EC]"
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-1 gap-1.5 sm:max-w-xs">
                <Input
                  value={draftComments[lightboxImage.id] ?? ""}
                  onChange={(e) =>
                    setDraftComments((prev) => ({
                      ...prev,
                      [lightboxImage.id]: e.target.value,
                    }))
                  }
                  placeholder="Коментар..."
                  className="h-8 border-[#3A332D] bg-[#171310] text-xs text-[#F5F1EC]"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="accent"
                  onClick={() => saveComment(lightboxImage)}
                  disabled={isPending}
                  className="h-8 px-3 text-xs font-medium"
                >
                  OK
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
