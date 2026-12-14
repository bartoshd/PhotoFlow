"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import JSZip from "jszip";
import {
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FolderDown,
  GraduationCap,
  Heart,
  Image as ImageIcon,
  KeyRound,
  Lock,
  LogOut,
  Printer,
  Search,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import {
  confirmAlbumSelectionAction,
  saveAlbumChoiceAction,
  verifyStudentPinAction,
  type ParentPortalPayload,
} from "@/app/actions/albums";
import { MasonryGrid } from "@/components/shared/masonry-grid";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatDateUk } from "@/lib/utils";

type AlbumTag = "COVER" | "SPREAD" | "RETOUCH" | "PRINT";

const TAG_DEFS: Array<{
  tag: AlbumTag;
  label: string;
  hint: string;
  icon: typeof Star;
}> = [
  { tag: "COVER", label: "У віньєтку", hint: "Головний портрет", icon: Star },
  { tag: "SPREAD", label: "У розворот", hint: "Персональна сторінка", icon: BookOpen },
  { tag: "RETOUCH", label: "Ретуш", hint: "Детальна обробка", icon: Sparkles },
  { tag: "PRINT", label: "У друк", hint: "Додатковий друк", icon: Printer },
];

export interface PublicAlbumProjectInfo {
  id: string;
  classToken: string;
  title: string;
  schoolName: string | null;
  className: string | null;
  deadline: string | null;
  maxPortraitsPerChild: number;
  maxCommonLikes: number;
  allowDownload: boolean;
}

function buildPhotoSrc(
  photoId: string,
  studentToken: string,
  download = false
): string {
  const params = new URLSearchParams({
    id: photoId,
    st: studentToken,
    ...(download ? { download: "1" } : {}),
  });
  return `/api/albums/image?${params.toString()}`;
}

export function ParentAlbumPortal({
  studio,
  project,
  classStudents,
  initialPortal,
}: {
  studio: { businessName: string; logoUrl: string | null; brandColor: string };
  project: PublicAlbumProjectInfo;
  classStudents?: Array<{
    id: string;
    name: string;
    status: "PENDING" | "IN_PROGRESS" | "CONFIRMED";
  }>;
  initialPortal: ParentPortalPayload | null;
}) {
  const [portal, setPortal] = useState<ParentPortalPayload | null>(initialPortal);

  // PIN gate state
  const [studentQuery, setStudentQuery] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [pinCode, setPinCode] = useState("");
  const [gateError, setGateError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Portal workspace state
  const [activeTab, setActiveTab] = useState<"individual" | "common">(
    "individual"
  );
  const [toast, setToast] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [lightbox, setLightbox] = useState<{
    kind: "individual" | "common";
    index: number;
  } | null>(null);
  const [zipLoading, setZipLoading] = useState(false);

  // Confirmation form state (synced when portal loads)
  const [bookCaption, setBookCaption] = useState(
    initialPortal?.student.bookCaption ?? ""
  );
  const [parentName, setParentName] = useState(
    initialPortal?.student.parentName ?? ""
  );
  const [parentContact, setParentContact] = useState(
    initialPortal?.student.parentContact ?? ""
  );
  const [parentComment, setParentComment] = useState(
    initialPortal?.student.parentComment ?? ""
  );

  useEffect(() => {
    if (portal) {
      setBookCaption(portal.student.bookCaption);
      setParentName(portal.student.parentName);
      setParentContact(portal.student.parentContact);
      setParentComment(portal.student.parentComment);
    }
  }, [portal?.student.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredStudents = useMemo(() => {
    const list = classStudents ?? [];
    const q = studentQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((s) => s.name.toLowerCase().includes(q));
  }, [classStudents, studentQuery]);

  // Keyboard navigation in lightbox
  useEffect(() => {
    if (!lightbox || !portal) return;
    const list =
      lightbox.kind === "individual"
        ? portal.individualPhotos
        : portal.commonPhotos;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
      if (e.key === "ArrowRight") {
        setLightbox((prev) =>
          prev ? { ...prev, index: (prev.index + 1) % list.length } : null
        );
      }
      if (e.key === "ArrowLeft") {
        setLightbox((prev) =>
          prev
            ? { ...prev, index: (prev.index - 1 + list.length) % list.length }
            : null
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, portal]);

  function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setGateError(null);
    if (!selectedStudentId) {
      setGateError("Оберіть ім’я вашої дитини зі списку");
      return;
    }

    startTransition(async () => {
      const res = await verifyStudentPinAction({
        classToken: project.classToken,
        studentId: selectedStudentId,
        pinCode,
      });
      if (!res.ok || !res.data) {
        setGateError(res.ok ? "Помилка входу" : res.error);
        return;
      }
      setPortal(res.data);
      setPinCode("");
      if (
        res.data.individualPhotos.length === 0 &&
        res.data.commonPhotos.length > 0
      ) {
        setActiveTab("common");
      }
    });
  }

  function showToast(type: "ok" | "err", text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3200);
  }

  function toggleTag(photoId: string, tag: AlbumTag) {
    if (!portal) return;
    const target = portal.individualPhotos.find((p) => p.id === photoId);
    if (!target) return;

    const hasTag = target.tags.includes(tag);
    const nextTags = hasTag
      ? target.tags.filter((t) => t !== tag)
      : [...target.tags, tag];

    // Optimistic update
    setPortal((prev) =>
      prev
        ? {
            ...prev,
            individualPhotos: prev.individualPhotos.map((p) =>
              p.id === photoId ? { ...p, tags: nextTags } : p
            ),
          }
        : prev
    );

    startTransition(async () => {
      const res = await saveAlbumChoiceAction({
        studentToken: portal.student.accessToken,
        photoId,
        tags: nextTags,
      });
      if (!res.ok) {
        showToast("err", res.error);
      }
    });
  }

  function savePhotoComment(photoId: string, comment: string) {
    if (!portal) return;
    startTransition(async () => {
      const res = await saveAlbumChoiceAction({
        studentToken: portal.student.accessToken,
        photoId,
        comment,
      });
      if (!res.ok) showToast("err", res.error);
    });
  }

  function toggleCommonLike(photoId: string) {
    if (!portal) return;
    const target = portal.commonPhotos.find((p) => p.id === photoId);
    if (!target) return;

    const currentLikes = portal.commonPhotos.filter((p) => p.isLiked).length;
    const nextLiked = !target.isLiked;

    if (nextLiked && currentLikes >= project.maxCommonLikes) {
      showToast(
        "err",
        `Ви вже обрали максимум (${project.maxCommonLikes}) спільних фото. Зніміть один лайк, щоб обрати інше.`
      );
      return;
    }

    // Optimistic update
    setPortal((prev) =>
      prev
        ? {
            ...prev,
            commonPhotos: prev.commonPhotos.map((p) =>
              p.id === photoId
                ? {
                    ...p,
                    isLiked: nextLiked,
                    totalLikes: Math.max(
                      0,
                      p.totalLikes + (nextLiked ? 1 : -1)
                    ),
                  }
                : p
            ),
          }
        : prev
    );

    startTransition(async () => {
      const res = await saveAlbumChoiceAction({
        studentToken: portal.student.accessToken,
        photoId,
        isLiked: nextLiked,
      });
      if (!res.ok) {
        // Revert on error
        setPortal((prev) =>
          prev
            ? {
                ...prev,
                commonPhotos: prev.commonPhotos.map((p) =>
                  p.id === photoId
                    ? {
                        ...p,
                        isLiked: !nextLiked,
                        totalLikes: Math.max(
                          0,
                          p.totalLikes + (nextLiked ? -1 : 1)
                        ),
                      }
                    : p
                ),
              }
            : prev
        );
        showToast("err", res.error);
      } else if (typeof res.data?.totalLikesForPhoto === "number") {
        setPortal((prev) =>
          prev
            ? {
                ...prev,
                commonPhotos: prev.commonPhotos.map((p) =>
                  p.id === photoId
                    ? { ...p, totalLikes: res.data!.totalLikesForPhoto! }
                    : p
                ),
              }
            : prev
        );
      }
    });
  }

  async function handleDownloadZip() {
    if (!portal) return;
    const pickedIndividual = portal.individualPhotos.filter(
      (p) => p.tags.length > 0
    );
    const allIndividual =
      pickedIndividual.length > 0 ? pickedIndividual : portal.individualPhotos;
    const likedCommon = portal.commonPhotos.filter((p) => p.isLiked);
    const items = [
      ...allIndividual.map((p) => ({ id: p.id, name: `portrait-${p.filename}.jpg` })),
      ...likedCommon.map((p) => ({ id: p.id, name: `class-${p.filename}.jpg` })),
    ];

    if (items.length === 0) {
      showToast("err", "Немає фото для завантаження");
      return;
    }

    setZipLoading(true);
    try {
      const zip = new JSZip();
      for (const item of items) {
        const res = await fetch(
          buildPhotoSrc(item.id, portal.student.accessToken, true)
        );
        if (res.ok) {
          const blob = await res.blob();
          zip.file(item.name, blob);
        }
      }
      const archive = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(archive);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${portal.student.name}-album.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast("ok", `ZIP-архів сформовано (${items.length} фото)`);
    } catch {
      showToast("err", "Не вдалося зібрати ZIP-архів");
    } finally {
      setZipLoading(false);
    }
  }

  function handleConfirmSelection(e: React.FormEvent) {
    e.preventDefault();
    if (!portal) return;

    startTransition(async () => {
      const res = await confirmAlbumSelectionAction({
        studentToken: portal.student.accessToken,
        bookCaption,
        parentName,
        parentContact,
        parentComment,
      });
      if (!res.ok) {
        showToast("err", res.error);
        return;
      }
      setPortal((prev) =>
        prev
          ? {
              ...prev,
              student: {
                ...prev.student,
                bookCaption,
                status: "CONFIRMED",
                confirmedAt: new Date().toISOString(),
              },
            }
          : prev
      );
      showToast("ok", "Вибір родини підтверджено та надіслано фотографу!");
    });
  }

  /* ---------------------------------------------------------------------- */
  /*                               GATE SCREEN                              */
  /* ---------------------------------------------------------------------- */
  if (!portal) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] text-[#1F1A17] dark:bg-[#171310] dark:text-[#F5F1EC]">
        <header className="border-b border-border bg-card/80 backdrop-blur">
          <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
            <div className="flex items-center gap-3">
              {studio.logoUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={studio.logoUrl}
                  alt={studio.businessName}
                  className="h-9 w-auto object-contain"
                />
              ) : (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/brand/bartosh-logo_light-bg.svg"
                    alt="BARTOSH photography"
                    className="h-7 w-auto dark:hidden"
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/brand/bartosh-logo_dark-bg.svg"
                    alt="BARTOSH photography"
                    className="hidden h-7 w-auto dark:block"
                  />
                </>
              )}
              <div className="border-l pl-3">
                <p className="font-display text-[11px] uppercase tracking-[0.28em] text-muted-foreground">
                  Випускні альбоми
                </p>
              </div>
            </div>
            {project.deadline ? (
              <Badge variant="outline" className="gap-1.5 font-mono text-xs">
                <Calendar className="h-3.5 w-3.5" />
                <span>До {formatDateUk(project.deadline)}</span>
              </Badge>
            ) : null}
          </div>
        </header>

        <main className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
          <div className="mb-6 space-y-2 text-center">
            <div className="mx-auto inline-flex items-center gap-1.5 border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-medium text-foreground">
              <GraduationCap className="h-3.5 w-3.5 text-primary" />
              <span>Приватний вибір для батьків</span>
            </div>
            <h1 className="font-display text-3xl font-light tracking-tight sm:text-4xl">
              {project.title}
            </h1>
            {project.schoolName || project.className ? (
              <p className="text-sm text-muted-foreground">
                {[project.schoolName, project.className].filter(Boolean).join(" · ")}
              </p>
            ) : null}
            <p className="mx-auto max-w-lg text-sm text-muted-foreground">
              Оберіть свою дитину та введіть персональний 4-значний PIN-код, щоб побачити портрети дитини та проголосувати за спільні кадри класу.
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 font-display text-lg font-light">
                <Lock className="h-4 w-4 text-primary" />
                <span>Вхід до кабінету дитини</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUnlock} className="space-y-5">
                {gateError ? (
                  <div className="border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {gateError}
                  </div>
                ) : null}

                <div className="space-y-2">
                  <Label>1. Знайдіть та оберіть учня</Label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Почніть вводити прізвище або ім’я..."
                      className="pl-9"
                      value={studentQuery}
                      onChange={(e) => setStudentQuery(e.target.value)}
                    />
                  </div>
                  <div className="max-h-60 divide-y overflow-y-auto border bg-background">
                    {filteredStudents.length === 0 ? (
                      <p className="p-4 text-center text-xs text-muted-foreground">
                        Учнів за запитом не знайдено
                      </p>
                    ) : (
                      filteredStudents.map((s) => {
                        const selected = selectedStudentId === s.id;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setSelectedStudentId(s.id)}
                            className={cn(
                              "flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm transition-colors",
                              selected
                                ? "bg-primary text-primary-foreground"
                                : "hover:bg-muted/60"
                            )}
                          >
                            <span className="font-medium">{s.name}</span>
                            {s.status === "CONFIRMED" ? (
                              <span
                                className={cn(
                                  "text-[11px]",
                                  selected
                                    ? "text-primary-foreground/80"
                                    : "text-emerald-700 dark:text-emerald-400"
                                )}
                              >
                                ✓ Підтверджено
                              </span>
                            ) : null}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="parent-pin">
                    2. Персональний PIN-код (4 цифри)
                  </Label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="parent-pin"
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="Напр. 4821"
                      className="pl-9 font-mono tracking-[0.35em]"
                      value={pinCode}
                      onChange={(e) =>
                        setPinCode(e.target.value.replace(/\D/g, "").slice(0, 4))
                      }
                      required
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={isPending || !selectedStudentId || pinCode.length !== 4}
                >
                  {isPending ? "Перевірка PIN..." : "Відкрити фото дитини →"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  /* ---------------------------------------------------------------------- */
  /*                              UNLOCKED PORTAL                           */
  /* ---------------------------------------------------------------------- */
  const pickedIndividualCount = portal.individualPhotos.filter(
    (p) => p.tags.length > 0
  ).length;
  const coverPhoto = portal.individualPhotos.find((p) =>
    p.tags.includes("COVER")
  );
  const commonLikesUsed = portal.commonPhotos.filter((p) => p.isLiked).length;

  const lightboxList =
    lightbox?.kind === "individual"
      ? portal.individualPhotos
      : portal.commonPhotos;
  const currentLightboxItem =
    lightbox && lightboxList[lightbox.index]
      ? lightboxList[lightbox.index]
      : null;

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1F1A17] dark:bg-[#171310] dark:text-[#F5F1EC]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-[0.28em] text-muted-foreground">
              {studio.businessName} · {project.title}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate font-display text-lg font-light sm:text-xl">
                {portal.student.name}
              </h1>
              {portal.student.status === "CONFIRMED" ? (
                <Badge className="gap-1 bg-emerald-600 text-white">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Вибір підтверджено</span>
                </Badge>
              ) : (
                <Badge variant="outline">
                  Портретів: {pickedIndividualCount} · Спільних ❤️:{" "}
                  {commonLikesUsed}/{project.maxCommonLikes}
                </Badge>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {project.allowDownload ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                disabled={zipLoading}
                onClick={() => void handleDownloadZip()}
              >
                <FolderDown className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {zipLoading ? "Архівація..." : "Завантажити ZIP"}
                </span>
              </Button>
            ) : null}

            <Button
              type="button"
              size="sm"
              onClick={() => {
                document
                  .getElementById("album-confirm-section")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              Підтвердити вибір
            </Button>

            {classStudents ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                title="Змінити дитину"
                onClick={() => setPortal(null)}
              >
                <LogOut className="h-4 w-4" />
              </Button>
            ) : null}
          </div>
        </div>
      </header>

      {toast ? (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm border bg-card px-4 py-3 shadow-lg">
          <p
            className={cn(
              "text-sm font-medium",
              toast.type === "err" ? "text-destructive" : "text-emerald-700 dark:text-emerald-400"
            )}
          >
            {toast.text}
          </p>
        </div>
      ) : null}

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:py-8">
        {/* Summary & Tabs */}
        <div className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant={activeTab === "individual" ? "default" : "outline"}
              onClick={() => setActiveTab("individual")}
              className="gap-2"
            >
              <ImageIcon className="h-4 w-4" />
              <span>
                Портрети дитини ({portal.individualPhotos.length})
              </span>
            </Button>
            <Button
              type="button"
              variant={activeTab === "common" ? "default" : "outline"}
              onClick={() => setActiveTab("common")}
              className="gap-2"
            >
              <Heart className="h-4 w-4" />
              <span>
                Спільні фото класу ({portal.commonPhotos.length})
              </span>
            </Button>
          </div>

          <div className="text-xs text-muted-foreground">
            {coverPhoto ? (
              <span>
                Головний портрет у віньєтку:{" "}
                <strong className="font-mono text-foreground">
                  {coverPhoto.filename}
                </strong>
              </span>
            ) : (
              <span>Оберіть 1 кадр «У віньєтку» та проголосуйте за спільні фото.</span>
            )}
          </div>
        </div>

        {/* TAB 1: INDIVIDUAL CHILD PORTRAITS */}
        {activeTab === "individual" ? (
          portal.individualPhotos.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                Індивідуальні портрети для дитини ще завантажуються. Перейдіть на вкладку «Спільні фото класу», щоб уже проголосувати за групові кадри.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {portal.individualPhotos.map((photo, idx) => {
                const isPicked = photo.tags.length > 0;
                const isCover = photo.tags.includes("COVER");
                return (
                  <Card
                    key={photo.id}
                    className={cn(
                      "overflow-hidden transition-all duration-300 hover:-translate-y-0.5",
                      isCover
                        ? "border-primary ring-2 ring-primary/40"
                        : isPicked
                          ? "border-foreground/50"
                          : ""
                    )}
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() =>
                        setLightbox({ kind: "individual", index: idx })
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter")
                          setLightbox({ kind: "individual", index: idx });
                      }}
                      className="group relative aspect-[3/4] cursor-zoom-in overflow-hidden bg-muted"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={buildPhotoSrc(photo.id, portal.student.accessToken)}
                        alt={photo.filename}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                      {isCover ? (
                        <span className="absolute left-3 top-3 flex items-center gap-1 bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground">
                          <Star className="h-3.5 w-3.5 fill-current" />
                          <span>У віньєтку</span>
                        </span>
                      ) : null}
                      <span className="absolute bottom-2 left-2 bg-black/70 px-2 py-0.5 font-mono text-[11px] text-white">
                        {photo.filename}
                      </span>
                      {project.allowDownload ? (
                        <a
                          href={buildPhotoSrc(
                            photo.id,
                            portal.student.accessToken,
                            true
                          )}
                          onClick={(e) => e.stopPropagation()}
                          title="Завантажити фото"
                          className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center bg-black/75 text-white hover:bg-primary hover:text-primary-foreground"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      ) : null}
                    </div>

                    <CardContent className="space-y-3 p-3.5">
                      <div className="grid grid-cols-2 gap-1.5">
                        {TAG_DEFS.map(({ tag, label, icon: Icon }) => {
                          const active = photo.tags.includes(tag);
                          return (
                            <Button
                              key={tag}
                              type="button"
                              size="sm"
                              variant={active ? "default" : "outline"}
                              onClick={() => toggleTag(photo.id, tag)}
                              className="h-8 justify-start gap-1.5 px-2.5 text-xs"
                            >
                              <Icon
                                className={cn(
                                  "h-3.5 w-3.5 shrink-0",
                                  active && tag === "COVER" && "fill-current"
                                )}
                              />
                              <span className="truncate">{label}</span>
                            </Button>
                          );
                        })}
                      </div>

                      <Input
                        placeholder="Коментар до кадру (напр. прибрати подряпину)..."
                        className="h-8 text-xs"
                        value={photo.comment}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPortal((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  individualPhotos: prev.individualPhotos.map(
                                    (p) =>
                                      p.id === photo.id
                                        ? { ...p, comment: val }
                                        : p
                                  ),
                                }
                              : prev
                          );
                        }}
                        onBlur={(e) => savePhotoComment(photo.id, e.target.value)}
                      />
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )
        ) : null}

        {/* TAB 2: COMMON CLASS PHOTOS (MASONRY + VOTING) */}
        {activeTab === "common" ? (
          portal.commonPhotos.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                Спільні фото класу ще не завантажені фотографом.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border bg-card px-4 py-3 text-xs sm:text-sm">
                <span>
                  Ставте <strong>❤️ подобається</strong> груповим кадрам, які хочете бачити в альбомі. Найпопулярніші увійдуть у книгу!
                </span>
                <Badge variant="secondary" className="font-mono">
                  Ваш ліміт: {commonLikesUsed} / {project.maxCommonLikes} ❤️
                </Badge>
              </div>

              <MasonryGrid
                items={portal.commonPhotos}
                getKey={(photo) => photo.id}
                renderItem={(photo, idx) => (
                  <div
                    className={cn(
                      "overflow-hidden border bg-card transition-all duration-300 hover:-translate-y-0.5",
                      photo.isLiked && "border-primary ring-2 ring-primary/40"
                    )}
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setLightbox({ kind: "common", index: idx })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter")
                          setLightbox({ kind: "common", index: idx });
                      }}
                      className="group relative cursor-zoom-in overflow-hidden bg-muted"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={buildPhotoSrc(photo.id, portal.student.accessToken)}
                        alt={photo.filename}
                        loading="lazy"
                        className="w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 p-3">
                      <span className="truncate font-mono text-xs text-muted-foreground">
                        {photo.filename}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {project.allowDownload ? (
                          <Button
                            asChild
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            title="Завантажити фото"
                          >
                            <a
                              href={buildPhotoSrc(
                                photo.id,
                                portal.student.accessToken,
                                true
                              )}
                            >
                              <Download className="h-3.5 w-3.5" />
                            </a>
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          variant={photo.isLiked ? "default" : "outline"}
                          onClick={() => toggleCommonLike(photo.id)}
                          className="h-8 gap-1.5 font-mono"
                        >
                          <Heart
                            className={cn(
                              "h-3.5 w-3.5",
                              photo.isLiked && "fill-current"
                            )}
                          />
                          <span>{photo.totalLikes}</span>
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              />
            </div>
          )
        ) : null}

        {/* FAMILY CONFIRMATION CARD */}
        <Card id="album-confirm-section" className="border-primary/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-display text-xl font-light">
              <CheckCircle2 className="h-5 w-5 text-primary" />
              <span>Підтвердження вибору родини та підпису у книгу</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleConfirmSelection} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="book-caption">
                    Точне написання імені та прізвища дитини в альбомі *
                  </Label>
                  <Input
                    id="book-caption"
                    value={bookCaption}
                    onChange={(e) => setBookCaption(e.target.value)}
                    placeholder="Напр. Данило Коваленко"
                    required
                  />
                  <p className="text-xs text-muted-foreground">
                    Обов’язково перевірте літери — саме цей підпис піде у друк поруч із портретом.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="p-name">Ваше ім’я (мама / тато)</Label>
                  <Input
                    id="p-name"
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    placeholder="Олена Коваленко"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="p-contact">Телефон або Telegram для уточнень</Label>
                  <Input
                    id="p-contact"
                    value={parentContact}
                    onChange={(e) => setParentContact(e.target.value)}
                    placeholder="+380... / @username"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-comment">Загальні побажання фотографу чи верстальнику</Label>
                <Textarea
                  id="p-comment"
                  rows={2}
                  placeholder="Напр. 2 друкованих портрети 15×21, цитата для віньєтки..."
                  value={parentComment}
                  onChange={(e) => setParentComment(e.target.value)}
                />
              </div>

              <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground">
                  Обрано портретів із тегами: <strong>{pickedIndividualCount}</strong>{" "}
                  (рекомендовано до {project.maxPortraitsPerChild}) · Спільні фото:{" "}
                  <strong>
                    {commonLikesUsed}/{project.maxCommonLikes} ❤️
                  </strong>
                </p>
                <Button type="submit" disabled={isPending} className="gap-2">
                  <Check className="h-4 w-4" />
                  <span>
                    {portal.student.status === "CONFIRMED"
                      ? "Оновити та підтвердити повторно"
                      : "Підтвердити вибір родини"}
                  </span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </main>

      {/* Lightbox */}
      {lightbox && currentLightboxItem ? (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white"
          onClick={() => setLightbox(null)}
        >
          <div
            className="flex items-center justify-between px-4 py-3"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="font-mono text-xs text-white/80">
              {currentLightboxItem.filename} · {lightbox.index + 1}/
              {lightboxList.length}
            </span>
            <button
              type="button"
              onClick={() => setLightbox(null)}
              className="p-1.5 text-white/80 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div
            className="relative flex flex-1 items-center justify-center px-12"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() =>
                setLightbox((prev) =>
                  prev
                    ? {
                        ...prev,
                        index:
                          (prev.index - 1 + lightboxList.length) %
                          lightboxList.length,
                      }
                    : null
                )
              }
              className="absolute left-3 border border-white/20 bg-black/60 p-2 hover:bg-white/10"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={buildPhotoSrc(
                currentLightboxItem.id,
                portal.student.accessToken
              )}
              alt={currentLightboxItem.filename}
              className="max-h-[75vh] max-w-full object-contain"
            />

            <button
              type="button"
              onClick={() =>
                setLightbox((prev) =>
                  prev
                    ? { ...prev, index: (prev.index + 1) % lightboxList.length }
                    : null
                )
              }
              className="absolute right-3 border border-white/20 bg-black/60 p-2 hover:bg-white/10"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>

          <div
            className="flex flex-wrap items-center justify-center gap-2 border-t border-white/15 px-4 py-3"
            onClick={(e) => e.stopPropagation()}
          >
            {lightbox.kind === "individual" && "tags" in currentLightboxItem ? (
              TAG_DEFS.map(({ tag, label, icon: Icon }) => {
                const active = currentLightboxItem.tags.includes(tag);
                return (
                  <Button
                    key={tag}
                    type="button"
                    size="sm"
                    variant={active ? "default" : "outline"}
                    onClick={() => toggleTag(currentLightboxItem.id, tag)}
                    className={cn(
                      "gap-1.5",
                      !active && "border-white/30 bg-transparent text-white hover:bg-white/10"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </Button>
                );
              })
            ) : "isLiked" in currentLightboxItem ? (
              <Button
                type="button"
                size="sm"
                variant={currentLightboxItem.isLiked ? "default" : "outline"}
                onClick={() => toggleCommonLike(currentLightboxItem.id)}
                className={cn(
                  "gap-1.5",
                  !currentLightboxItem.isLiked &&
                    "border-white/30 bg-transparent text-white hover:bg-white/10"
                )}
              >
                <Heart
                  className={cn(
                    "h-4 w-4",
                    currentLightboxItem.isLiked && "fill-current"
                  )}
                />
                <span>
                  {currentLightboxItem.isLiked
                    ? "Вподобано"
                    : "Подобається"} ({currentLightboxItem.totalLikes})
                </span>
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
