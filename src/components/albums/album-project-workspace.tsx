"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Check,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Heart,
  ImagePlus,
  KeyRound,
  ListPlus,
  Pencil,
  Printer,
  Settings,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import {
  addAlbumPhotosBatchAction,
  addAlbumStudentAction,
  bulkAddAlbumStudentsAction,
  deleteAlbumPhotoAction,
  deleteAlbumProjectAction,
  deleteAlbumStudentAction,
  importDriveToAlbumAction,
  updateAlbumProjectAction,
  updateAlbumStudentMetaAction,
} from "@/app/actions/albums";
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
import { uploadImagesWithR2OrFallback } from "@/lib/client-image-upload";
import { cn, formatDateUk } from "@/lib/utils";

export interface AlbumStudentRow {
  id: string;
  name: string;
  bookCaption: string;
  pinCode: string;
  accessToken: string;
  parentName: string | null;
  parentContact: string | null;
  parentComment: string | null;
  status: "PENDING" | "IN_PROGRESS" | "CONFIRMED";
  confirmedAt: string | null;
  photos: Array<{
    id: string;
    filename: string;
    previewUrl: string;
    tags: string[];
    comment: string | null;
  }>;
  commonLikesCount: number;
}

export interface AlbumCommonPhotoRow {
  id: string;
  filename: string;
  previewUrl: string;
  likesCount: number;
  likedByNames: string[];
  comments: string[];
}

export interface AlbumProjectDetailData {
  id: string;
  classToken: string;
  title: string;
  schoolName: string | null;
  className: string | null;
  shootId: string | null;
  shootTitle: string | null;
  clientId: string | null;
  clientName: string | null;
  maxPortraitsPerChild: number;
  maxCommonLikes: number;
  allowDownload: boolean;
  commonDriveUrl: string | null;
  deadline: string | null;
  notes: string | null;
  students: AlbumStudentRow[];
  commonPhotos: AlbumCommonPhotoRow[];
}

const STATUS_META: Record<
  AlbumStudentRow["status"],
  { label: string; className: string }
> = {
  PENDING: {
    label: "Очікує",
    className: "border-border bg-muted text-muted-foreground",
  },
  IN_PROGRESS: {
    label: "Обирає",
    className: "border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300",
  },
  CONFIRMED: {
    label: "Підтверджено",
    className: "border-emerald-600/40 bg-emerald-600/15 text-emerald-800 dark:text-emerald-300",
  },
};

function resolveAdminThumb(photo: { id: string; previewUrl: string }): string {
  if (photo.previewUrl.includes("drive.google.com")) {
    return `/api/albums/image?id=${encodeURIComponent(photo.id)}`;
  }
  return photo.previewUrl;
}

export function AlbumProjectWorkspace({
  project,
}: {
  project: AlbumProjectDetailData;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"students" | "common" | "layout">(
    "students"
  );
  const [isPending, startTransition] = useTransition();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedFlag, setCopiedFlag] = useState<string | null>(null);

  // Add students modals
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [singleOpen, setSingleOpen] = useState(false);
  const [singleName, setSingleName] = useState("");
  const [singleParentName, setSingleParentName] = useState("");
  const [singleParentContact, setSingleParentContact] = useState("");

  // Student photos manager modal
  const [activeStudentId, setActiveStudentId] = useState<string | null>(null);
  const [studentDriveUrl, setStudentDriveUrl] = useState("");
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);

  // Student edit modal
  const [editStudent, setEditStudent] = useState<AlbumStudentRow | null>(null);
  const [editStudentName, setEditStudentName] = useState("");
  const [editStudentCaption, setEditStudentCaption] = useState("");
  const [editStudentPin, setEditStudentPin] = useState("");
  const [editStudentStatus, setEditStudentStatus] =
    useState<AlbumStudentRow["status"]>("PENDING");

  // Common photos controls
  const [commonDriveUrl, setCommonDriveUrl] = useState(
    project.commonDriveUrl ?? ""
  );
  const [commonSort, setCommonSort] = useState<"votes" | "order">("votes");

  // Project settings modal
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cfgTitle, setCfgTitle] = useState(project.title);
  const [cfgSchool, setCfgSchool] = useState(project.schoolName ?? "");
  const [cfgClass, setCfgClass] = useState(project.className ?? "");
  const [cfgMaxPortraits, setCfgMaxPortraits] = useState(
    String(project.maxPortraitsPerChild)
  );
  const [cfgMaxLikes, setCfgMaxLikes] = useState(String(project.maxCommonLikes));
  const [cfgAllowDownload, setCfgAllowDownload] = useState(project.allowDownload);
  const [cfgDeadline, setCfgDeadline] = useState(
    project.deadline ? project.deadline.slice(0, 10) : ""
  );
  const [cfgNotes, setCfgNotes] = useState(project.notes ?? "");

  const activeStudent = useMemo(
    () => project.students.find((s) => s.id === activeStudentId) ?? null,
    [project.students, activeStudentId]
  );

  const sortedCommon = useMemo(() => {
    if (commonSort === "order") return project.commonPhotos;
    return [...project.commonPhotos].sort(
      (a, b) =>
        b.likesCount - a.likesCount || a.filename.localeCompare(b.filename)
    );
  }, [project.commonPhotos, commonSort]);

  const confirmedCount = project.students.filter(
    (s) => s.status === "CONFIRMED"
  ).length;

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedFlag(key);
      setTimeout(() => setCopiedFlag(null), 2000);
    } catch {
      setErrorMessage("Не вдалося скопіювати в буфер обміну");
    }
  }

  function handleCopyAllPins() {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const classUrl = `${origin}/s/album/${project.classToken}`;
    const lines = [
      `📸 ${project.title}`,
      `Загальне посилання для батьків: ${classUrl}`,
      project.deadline ? `Дедлайн вибору: ${formatDateUk(project.deadline)}` : null,
      "",
      "Список учнів та PIN-кодів доступу:",
      ...project.students.map(
        (s, idx) => `${idx + 1}. ${s.name} — PIN: ${s.pinCode}`
      ),
    ].filter((v): v is string => v !== null);
    void copyText("pins", lines.join("\n"));
  }

  function handleBulkStudents(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    startTransition(async () => {
      const res = await bulkAddAlbumStudentsAction(project.id, bulkText);
      if (!res.ok) {
        setErrorMessage(res.error);
        return;
      }
      setBulkText("");
      setBulkOpen(false);
      setStatusMessage(`Додано учнів: ${res.data?.addedCount ?? 0}`);
      router.refresh();
    });
  }

  function handleSingleStudent(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    startTransition(async () => {
      const res = await addAlbumStudentAction({
        projectId: project.id,
        name: singleName,
        parentName: singleParentName,
        parentContact: singleParentContact,
      });
      if (!res.ok) {
        setErrorMessage(res.error);
        return;
      }
      setSingleName("");
      setSingleParentName("");
      setSingleParentContact("");
      setSingleOpen(false);
      router.refresh();
    });
  }

  async function handleFileUpload(
    files: FileList | null,
    studentId: string | null
  ) {
    if (!files || files.length === 0) return;
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const { items, usedR2 } = await uploadImagesWithR2OrFallback({
        targetId: project.id,
        folderPrefix: "albums",
        files: Array.from(files),
        onProgress: (cur, tot) =>
          setUploadProgress(`Обробка та завантаження ${cur}/${tot}...`),
      });
      setUploadProgress(null);

      if (items.length === 0) {
        setErrorMessage("Оберіть файли зображень (JPEG / PNG / WebP)");
        return;
      }

      startTransition(async () => {
        const res = await addAlbumPhotosBatchAction(
          items.map((item, idx) => ({
            projectId: project.id,
            studentId: studentId || undefined,
            kind: studentId ? "INDIVIDUAL" : "COMMON",
            filename: item.filename,
            previewUrl: item.previewUrl,
            downloadUrl: item.downloadUrl || undefined,
            storageKey: item.storageKey || undefined,
            sortOrder: idx + 1,
          }))
        );
        if (!res.ok) {
          setErrorMessage(res.error);
          return;
        }
        setStatusMessage(
          `Завантажено ${items.length} фото (${usedR2 ? "Cloudflare R2" : "стиснені прев’ю"})`
        );
        router.refresh();
      });
    } catch (err) {
      setUploadProgress(null);
      setErrorMessage(
        err instanceof Error ? err.message : "Помилка завантаження фото"
      );
    }
  }

  function handleImportDrive(studentId: string | null, folderUrl: string) {
    setErrorMessage(null);
    setStatusMessage(null);
    startTransition(async () => {
      const res = await importDriveToAlbumAction({
        projectId: project.id,
        folderUrl,
        studentId,
      });
      if (!res.ok) {
        setErrorMessage(res.error);
        return;
      }
      if (studentId) setStudentDriveUrl("");
      setStatusMessage(
        `Google Drive: додано ${res.data?.importedCount ?? 0} фото` +
          (res.data?.skippedCount
            ? ` (пропущено дублікатів: ${res.data.skippedCount})`
            : "")
      );
      router.refresh();
    });
  }

  function handleSaveStudentMeta(e: React.FormEvent) {
    e.preventDefault();
    if (!editStudent) return;
    setErrorMessage(null);
    startTransition(async () => {
      const res = await updateAlbumStudentMetaAction(editStudent.id, {
        name: editStudentName,
        bookCaption: editStudentCaption,
        pinCode: editStudentPin,
        status: editStudentStatus,
      });
      if (!res.ok) {
        setErrorMessage(res.error);
        return;
      }
      setEditStudent(null);
      router.refresh();
    });
  }

  function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    startTransition(async () => {
      const res = await updateAlbumProjectAction(project.id, {
        title: cfgTitle,
        schoolName: cfgSchool,
        className: cfgClass,
        shootId: project.shootId || undefined,
        clientId: project.clientId || undefined,
        maxPortraitsPerChild: Number(cfgMaxPortraits) || 4,
        maxCommonLikes: Number(cfgMaxLikes) || 15,
        allowDownload: cfgAllowDownload,
        commonDriveUrl: commonDriveUrl || undefined,
        deadline: cfgDeadline || undefined,
        notes: cfgNotes,
      });
      if (!res.ok) {
        setErrorMessage(res.error);
        return;
      }
      setSettingsOpen(false);
      setStatusMessage("Налаштування проєкту збережено");
      router.refresh();
    });
  }

  function handleDeleteProject() {
    if (!confirm("Видалити цей проєкт випускного альбому разом з усіма учнями та фото?")) {
      return;
    }
    startTransition(async () => {
      const res = await deleteAlbumProjectAction(project.id);
      if (!res.ok) {
        setErrorMessage(res.error);
        return;
      }
      router.push("/albums");
    });
  }

  function collectAllStudentTagFilenames(tag: string): string {
    const names = new Set<string>();
    for (const s of project.students) {
      for (const p of s.photos) {
        if (p.tags.includes(tag)) names.add(p.filename);
      }
    }
    return Array.from(names).join(", ");
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b pb-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1.5">
          <Link
            href="/albums"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Усі випускні альбоми</span>
          </Link>
          <h1 className="font-display text-2xl font-light tracking-tight sm:text-3xl">
            {project.title}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {project.schoolName || project.className ? (
              <span>
                {[project.schoolName, project.className]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            ) : null}
            <span>
              Готовність класу:{" "}
              <strong className="text-foreground">
                {confirmedCount}/{project.students.length}
              </strong>
            </span>
            <span>
              Спільні фото:{" "}
              <strong className="text-foreground">
                {project.commonPhotos.length}
              </strong>{" "}
              (ліміт ❤️: {project.maxCommonLikes})
            </span>
            {project.deadline ? (
              <span>
                Дедлайн:{" "}
                <strong className="text-foreground">
                  {formatDateUk(project.deadline)}
                </strong>
              </span>
            ) : null}
            {project.shootId && project.shootTitle ? (
              <Link
                href={`/shoots/${project.shootId}`}
                className="font-medium text-foreground underline"
              >
                Зйомка: {project.shootTitle}
              </Link>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CopyLinkButton
            path={`/s/album/${project.classToken}`}
            label="Посилання для батьків"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={handleCopyAllPins}
            disabled={project.students.length === 0}
          >
            {copiedFlag === "pins" ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <KeyRound className="h-3.5 w-3.5" />
            )}
            <span>
              {copiedFlag === "pins" ? "PIN-список скопійовано" : "Копіювати PIN-и"}
            </span>
          </Button>
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link href={`/s/album/${project.classToken}`} target="_blank">
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Портал класу</span>
            </Link>
          </Button>
          <Button asChild size="sm" className="gap-1.5">
            <a href={`/api/export/album/${project.id}`}>
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Excel для верстки</span>
            </a>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setSettingsOpen(true)}
            title="Налаштування проєкту"
          >
            <Settings className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {statusMessage ? (
        <div className="border border-emerald-600/30 bg-emerald-600/10 px-4 py-2.5 text-sm text-emerald-800 dark:text-emerald-300">
          {statusMessage}
        </div>
      ) : null}
      {errorMessage ? (
        <div className="border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
          {errorMessage}
        </div>
      ) : null}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b pb-3">
        <Button
          type="button"
          variant={activeTab === "students" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveTab("students")}
          className="gap-2"
        >
          <Users className="h-4 w-4" />
          <span>Клас та учні ({project.students.length})</span>
        </Button>
        <Button
          type="button"
          variant={activeTab === "common" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveTab("common")}
          className="gap-2"
        >
          <Heart className="h-4 w-4" />
          <span>Спільні фото та рейтинг ({project.commonPhotos.length})</span>
        </Button>
        <Button
          type="button"
          variant={activeTab === "layout" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveTab("layout")}
          className="gap-2"
        >
          <BookOpen className="h-4 w-4" />
          <span>
            Зведення для верстки ({confirmedCount}/{project.students.length})
          </span>
        </Button>
      </div>

      {/* TAB 1: STUDENTS */}
      {activeTab === "students" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              Кожен учень має окрему приватну папку портретів, 4-значний PIN та пряме Magic-посилання.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => setBulkOpen(true)}
              >
                <ListPlus className="h-4 w-4" />
                <span>Додати списком</span>
              </Button>
              <Button
                type="button"
                size="sm"
                className="gap-1.5"
                onClick={() => setSingleOpen(true)}
              >
                <Users className="h-4 w-4" />
                <span>+ Учень</span>
              </Button>
            </div>
          </div>

          {project.students.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-10 text-center">
                <p className="text-sm text-muted-foreground">
                  Список учнів порожній. Вставте список класу з Viber / Telegram / Excel — PIN-коди згенеруються автоматично.
                </p>
                <Button className="mt-4 gap-2" onClick={() => setBulkOpen(true)}>
                  <ListPlus className="h-4 w-4" />
                  <span>Вставити список учнів</span>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {project.students.map((student, index) => {
                const statusInfo = STATUS_META[student.status];
                const coverPhotos = student.photos.filter((p) =>
                  p.tags.includes("COVER")
                );
                const taggedCount = student.photos.filter(
                  (p) => p.tags.length > 0
                ).length;

                return (
                  <Card key={student.id}>
                    <CardContent className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs text-muted-foreground">
                              #{index + 1}
                            </span>
                            <h3 className="truncate font-medium">
                              {student.name}
                            </h3>
                            <Badge variant="outline" className="font-mono text-[11px]">
                              PIN: {student.pinCode}
                            </Badge>
                          </div>
                          {student.bookCaption &&
                          student.bookCaption !== student.name ? (
                            <p className="mt-0.5 text-xs text-primary">
                              У книгу: <strong>{student.bookCaption}</strong>
                            </p>
                          ) : null}
                        </div>
                        <span
                          className={cn(
                            "shrink-0 border px-2 py-0.5 text-[11px] font-medium",
                            statusInfo.className
                          )}
                        >
                          {statusInfo.label}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 border bg-muted/30 px-2.5 py-2 text-xs">
                        <div>
                          <span className="text-muted-foreground">Портрети:</span>{" "}
                          <strong>{student.photos.length}</strong>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Відмічено:</span>{" "}
                          <strong>{taggedCount}</strong>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Спільні ❤️:</span>{" "}
                          <strong>{student.commonLikesCount}</strong>
                        </div>
                      </div>

                      {coverPhotos.length > 0 ? (
                        <p className="text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">
                            Головний у віньєтку:
                          </span>{" "}
                          {coverPhotos.map((c) => c.filename).join(", ")}
                        </p>
                      ) : null}

                      {student.parentComment ? (
                        <p className="border-l-2 border-primary pl-2 text-xs text-muted-foreground">
                          {student.parentComment}
                        </p>
                      ) : null}

                      <div className="flex flex-wrap items-center gap-1.5 border-t pt-2.5">
                        <Button
                          type="button"
                          size="sm"
                          variant={student.photos.length === 0 ? "default" : "outline"}
                          className="gap-1.5"
                          onClick={() => setActiveStudentId(student.id)}
                        >
                          <ImagePlus className="h-3.5 w-3.5" />
                          <span>Фото ({student.photos.length})</span>
                        </Button>

                        <CopyLinkButton
                          path={`/s/album/s/${student.accessToken}`}
                          label="Прямий лінк"
                          variant="outline"
                        />

                        <Button
                          asChild
                          variant="outline"
                          size="icon"
                          title="Відкрити кабінет учня"
                        >
                          <Link
                            href={`/s/album/s/${student.accessToken}`}
                            target="_blank"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </Button>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          title="Редагувати дані / PIN"
                          onClick={() => {
                            setEditStudent(student);
                            setEditStudentName(student.name);
                            setEditStudentCaption(student.bookCaption);
                            setEditStudentPin(student.pinCode);
                            setEditStudentStatus(student.status);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="ml-auto text-destructive hover:text-destructive"
                          title="Видалити учня"
                          disabled={isPending}
                          onClick={() => {
                            if (confirm(`Видалити учня ${student.name} та його фото?`)) {
                              startTransition(async () => {
                                await deleteAlbumStudentAction(student.id);
                                router.refresh();
                              });
                            }
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* TAB 2: COMMON PHOTOS & LEADERBOARD */}
      {activeTab === "common" ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Upload Files */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Upload className="h-4 w-4 text-primary" />
                  <span>Завантажити спільні фото класу</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Label className="block cursor-pointer border border-dashed p-5 text-center transition-colors hover:bg-muted/40">
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    disabled={isPending || Boolean(uploadProgress)}
                    onChange={(e) => {
                      void handleFileUpload(e.target.files, null);
                      e.target.value = "";
                    }}
                  />
                  <span className="block text-sm font-medium">
                    {uploadProgress || "Оберіть до 60 спільних фото (JPEG / PNG)"}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    Автоматичне стиснення + пряме завантаження в Cloudflare R2 (або легкі прев’ю).
                  </span>
                </Label>
              </CardContent>
            </Card>

            {/* Google Drive Import */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Cloud className="h-4 w-4 text-primary" />
                  <span>Імпорт спільної папки Google Drive</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex gap-2">
                  <Input
                    placeholder="https://drive.google.com/drive/folders/..."
                    value={commonDriveUrl}
                    onChange={(e) => setCommonDriveUrl(e.target.value)}
                  />
                  <Button
                    type="button"
                    disabled={isPending || !commonDriveUrl.trim()}
                    onClick={() => handleImportDrive(null, commonDriveUrl)}
                  >
                    Імпорт
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Папка має бути відкрита на Google Drive («Усі, хто має посилання»). Кадри підтягнуться для голосування батьків.
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Sort & Copy Top N */}
          <div className="flex flex-wrap items-center justify-between gap-3 border bg-card p-3">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={commonSort === "votes" ? "default" : "outline"}
                onClick={() => setCommonSort("votes")}
              >
                За рейтингом (❤️)
              </Button>
              <Button
                type="button"
                size="sm"
                variant={commonSort === "order" ? "default" : "outline"}
                onClick={() => setCommonSort("order")}
              >
                За порядком файлів
              </Button>
            </div>

            {sortedCommon.length > 0 ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="gap-1.5"
                onClick={() => {
                  const topNames = [...project.commonPhotos]
                    .sort(
                      (a, b) =>
                        b.likesCount - a.likesCount ||
                        a.filename.localeCompare(b.filename)
                    )
                    .slice(0, project.maxCommonLikes)
                    .filter((p) => p.likesCount > 0)
                    .map((p) => p.filename)
                    .join(", ");
                  if (!topNames) {
                    setErrorMessage("Ще немає жодного лайку на спільних фото");
                    return;
                  }
                  void copyText("top-common", topNames);
                }}
              >
                {copiedFlag === "top-common" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>
                  Копіювати ТОП-{project.maxCommonLikes} для Lightroom
                </span>
              </Button>
            ) : null}
          </div>

          {sortedCommon.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Спільні кадри класу ще не завантажені.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {sortedCommon.map((photo, idx) => {
                const isTop =
                  commonSort === "votes" &&
                  photo.likesCount > 0 &&
                  idx < project.maxCommonLikes;
                return (
                  <Card
                    key={photo.id}
                    className={cn(
                      "overflow-hidden",
                      isTop && "border-primary ring-1 ring-primary/40"
                    )}
                  >
                    <div className="relative aspect-[4/3] bg-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={resolveAdminThumb(photo)}
                        alt={photo.filename}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                      {commonSort === "votes" && photo.likesCount > 0 ? (
                        <span className="absolute left-2 top-2 bg-primary px-2 py-0.5 font-mono text-xs font-semibold text-primary-foreground">
                          #{idx + 1}
                        </span>
                      ) : null}
                      <span className="absolute right-2 top-2 flex items-center gap-1 bg-black/75 px-2 py-0.5 text-xs font-medium text-white">
                        <Heart className="h-3 w-3 fill-current text-primary" />
                        <span>{photo.likesCount}</span>
                      </span>
                    </div>
                    <CardContent className="space-y-1.5 p-2.5">
                      <div className="flex items-center justify-between gap-1">
                        <p className="truncate font-mono text-xs font-medium">
                          {photo.filename}
                        </p>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-destructive hover:text-destructive"
                          onClick={() => {
                            startTransition(async () => {
                              await deleteAlbumPhotoAction(photo.id);
                              router.refresh();
                            });
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      {photo.likedByNames.length > 0 ? (
                        <p className="line-clamp-2 text-[11px] text-muted-foreground">
                          Обрали: {photo.likedByNames.join(", ")}
                        </p>
                      ) : (
                        <p className="text-[11px] text-muted-foreground">
                          Ще без голосів
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* TAB 3: LAYOUT SUMMARY FOR DESIGNER */}
      {activeTab === "layout" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border bg-card p-3">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { tag: "COVER", label: "Усі віньєтки (COVER)", icon: Star },
                  { tag: "SPREAD", label: "У розворот (SPREAD)", icon: BookOpen },
                  { tag: "RETOUCH", label: "На ретуш (RETOUCH)", icon: Sparkles },
                  { tag: "PRINT", label: "У друк (PRINT)", icon: Printer },
                ] as const
              ).map(({ tag, label, icon: Icon }) => (
                <Button
                  key={tag}
                  type="button"
                  size="sm"
                  variant="outline"
                  className="gap-1.5"
                  onClick={() => {
                    const list = collectAllStudentTagFilenames(tag);
                    if (!list) {
                      setErrorMessage(`Немає кадрів із тегом ${tag}`);
                      return;
                    }
                    void copyText(`tag-${tag}`, list);
                  }}
                >
                  {copiedFlag === `tag-${tag}` ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Icon className="h-3.5 w-3.5" />
                  )}
                  <span>{label}</span>
                </Button>
              ))}
            </div>

            <Button asChild size="sm" className="gap-1.5">
              <a href={`/api/export/album/${project.id}`}>
                <Download className="h-4 w-4" />
                <span>Завантажити Excel (.xlsx)</span>
              </a>
            </Button>
          </div>

          <div className="overflow-x-auto border bg-card">
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-muted/50 text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5">№</th>
                  <th className="px-3 py-2.5">Учень / ПІБ у книгу</th>
                  <th className="px-3 py-2.5">Статус</th>
                  <th className="px-3 py-2.5">У віньєтку (COVER)</th>
                  <th className="px-3 py-2.5">Розворот / Ретуш / Друк</th>
                  <th className="px-3 py-2.5">Коментар батьків</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {project.students.map((s, idx) => {
                  const statusInfo = STATUS_META[s.status];
                  const byTag = (tag: string) =>
                    s.photos
                      .filter((p) => p.tags.includes(tag))
                      .map((p) => p.filename)
                      .join(", ");

                  const cover = byTag("COVER");
                  const spread = byTag("SPREAD");
                  const retouch = byTag("RETOUCH");
                  const print = byTag("PRINT");

                  return (
                    <tr key={s.id} className="align-top">
                      <td className="px-3 py-2.5 font-mono text-muted-foreground">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-medium">{s.bookCaption || s.name}</p>
                        {s.bookCaption && s.bookCaption !== s.name ? (
                          <p className="text-[11px] text-muted-foreground">
                            У списку: {s.name}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={cn(
                            "inline-block border px-1.5 py-0.5 text-[10px] font-medium",
                            statusInfo.className
                          )}
                        >
                          {statusInfo.label}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-mono">
                        {cover || <span className="text-muted-foreground">—</span>}
                      </td>
                      <td className="space-y-0.5 px-3 py-2.5 font-mono text-[11px]">
                        {spread ? <p>📖 {spread}</p> : null}
                        {retouch ? <p>✨ {retouch}</p> : null}
                        {print ? <p>🖨 {print}</p> : null}
                        {!spread && !retouch && !print ? (
                          <span className="text-muted-foreground">—</span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {s.parentComment || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* Bulk Students Dialog */}
      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Додати учнів списком</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleBulkStudents} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="bulk-students">
                Імена / ПІБ учнів (кожен з нового рядка)
              </Label>
              <Textarea
                id="bulk-students"
                rows={10}
                placeholder={"Андрій Коваленко\nМарія Шевченко\nМаксим Бондаренко"}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                required
              />
              <p className="text-xs text-muted-foreground">
                Нумерація типу «1. » видаляється автоматично. Для кожного учня створиться унікальний 4-значний PIN та окреме посилання.
              </p>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBulkOpen(false)}>
                Скасувати
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Додавання..." : "Додати учнів"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Single Student Dialog */}
      <Dialog open={singleOpen} onOpenChange={setSingleOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Додати одного учня</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSingleStudent} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="s-name">Ім’я та прізвище дитини *</Label>
              <Input
                id="s-name"
                value={singleName}
                onChange={(e) => setSingleName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-pname">Ім’я одного з батьків</Label>
              <Input
                id="s-pname"
                value={singleParentName}
                onChange={(e) => setSingleParentName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-pcontact">Телефон / Telegram батьків</Label>
              <Input
                id="s-pcontact"
                value={singleParentContact}
                onChange={(e) => setSingleParentContact(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSingleOpen(false)}>
                Скасувати
              </Button>
              <Button type="submit" disabled={isPending}>
                Додати
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Student Photos Drawer Dialog */}
      <Dialog
        open={Boolean(activeStudent)}
        onOpenChange={(v) => {
          if (!v) setActiveStudentId(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          {activeStudent ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2">
                  <span>Портрети учня: {activeStudent.name}</span>
                  <Badge variant="outline" className="font-mono">
                    PIN: {activeStudent.pinCode}
                  </Badge>
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Label className="block cursor-pointer border border-dashed p-4 text-center hover:bg-muted/40">
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      disabled={isPending || Boolean(uploadProgress)}
                      onChange={(e) => {
                        void handleFileUpload(e.target.files, activeStudent.id);
                        e.target.value = "";
                      }}
                    />
                    <Upload className="mx-auto mb-1.5 h-5 w-5 text-primary" />
                    <span className="block text-sm font-medium">
                      {uploadProgress || "Завантажити портрети учня"}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Видно ТІЛЬКИ батькам цієї дитини
                    </span>
                  </Label>

                  <div className="space-y-2 border p-3">
                    <Label className="text-xs">Або папка Google Drive учня</Label>
                    <div className="flex gap-1.5">
                      <Input
                        placeholder="https://drive.google.com/drive/folders/..."
                        value={studentDriveUrl}
                        onChange={(e) => setStudentDriveUrl(e.target.value)}
                      />
                      <Button
                        type="button"
                        size="sm"
                        disabled={isPending || !studentDriveUrl.trim()}
                        onClick={() =>
                          handleImportDrive(activeStudent.id, studentDriveUrl)
                        }
                      >
                        Імпорт
                      </Button>
                    </div>
                  </div>
                </div>

                {activeStudent.photos.length === 0 ? (
                  <p className="border border-dashed py-8 text-center text-sm text-muted-foreground">
                    У цього учня ще немає завантажених портретів.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {activeStudent.photos.map((photo) => (
                      <div key={photo.id} className="overflow-hidden border bg-card">
                        <div className="relative aspect-[3/4] bg-muted">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={resolveAdminThumb(photo)}
                            alt={photo.filename}
                            className="h-full w-full object-cover"
                          />
                          {photo.tags.includes("COVER") ? (
                            <span className="absolute left-2 top-2 bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                              ВІНЬЄТКА
                            </span>
                          ) : null}
                        </div>
                        <div className="space-y-1 p-2">
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-mono text-xs">
                              {photo.filename}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-destructive hover:text-destructive"
                              onClick={() => {
                                startTransition(async () => {
                                  await deleteAlbumPhotoAction(photo.id);
                                  router.refresh();
                                });
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                          {photo.tags.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {photo.tags.map((t) => (
                                <Badge key={t} variant="secondary" className="text-[10px]">
                                  {t}
                                </Badge>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Edit Student Meta Dialog */}
      <Dialog
        open={Boolean(editStudent)}
        onOpenChange={(v) => {
          if (!v) setEditStudent(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Редагувати дані учня</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveStudentMeta} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="es-name">Ім’я у списку *</Label>
              <Input
                id="es-name"
                value={editStudentName}
                onChange={(e) => setEditStudentName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="es-cap">ПІБ у випускну книгу</Label>
              <Input
                id="es-cap"
                value={editStudentCaption}
                onChange={(e) => setEditStudentCaption(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="es-pin">PIN-код (4 цифри)</Label>
                <Input
                  id="es-pin"
                  maxLength={4}
                  value={editStudentPin}
                  onChange={(e) => setEditStudentPin(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Статус</Label>
                <Select
                  value={editStudentStatus}
                  onValueChange={(v) =>
                    setEditStudentStatus(v as AlbumStudentRow["status"])
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PENDING">Очікує</SelectItem>
                    <SelectItem value="IN_PROGRESS">Обирає</SelectItem>
                    <SelectItem value="CONFIRMED">Підтверджено</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditStudent(null)}
              >
                Скасувати
              </Button>
              <Button type="submit" disabled={isPending}>
                Зберегти
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Project Settings Dialog */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Налаштування випускного альбому</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cfg-title">Назва проєкту *</Label>
              <Input
                id="cfg-title"
                value={cfgTitle}
                onChange={(e) => setCfgTitle(e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cfg-school">Школа / заклад</Label>
                <Input
                  id="cfg-school"
                  value={cfgSchool}
                  onChange={(e) => setCfgSchool(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cfg-class">Клас / група</Label>
                <Input
                  id="cfg-class"
                  value={cfgClass}
                  onChange={(e) => setCfgClass(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cfg-mp">Портретів / учень</Label>
                <Input
                  id="cfg-mp"
                  type="number"
                  min={1}
                  max={30}
                  value={cfgMaxPortraits}
                  onChange={(e) => setCfgMaxPortraits(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cfg-ml">Ліміт спільних ❤️</Label>
                <Input
                  id="cfg-ml"
                  type="number"
                  min={1}
                  max={100}
                  value={cfgMaxLikes}
                  onChange={(e) => setCfgMaxLikes(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cfg-dl">Дедлайн</Label>
                <Input
                  id="cfg-dl"
                  type="date"
                  value={cfgDeadline}
                  onChange={(e) => setCfgDeadline(e.target.value)}
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={cfgAllowDownload}
                onChange={(e) => setCfgAllowDownload(e.target.checked)}
              />
              <span>Дозволити батькам скачувати прев’ю / ZIP</span>
            </label>

            <div className="space-y-1.5">
              <Label htmlFor="cfg-notes">Нотатки</Label>
              <Textarea
                id="cfg-notes"
                rows={3}
                value={cfgNotes}
                onChange={(e) => setCfgNotes(e.target.value)}
              />
            </div>

            <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleDeleteProject}
                disabled={isPending}
              >
                Видалити проєкт
              </Button>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSettingsOpen(false)}
                >
                  Скасувати
                </Button>
                <Button type="submit" disabled={isPending}>
                  Зберегти
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
