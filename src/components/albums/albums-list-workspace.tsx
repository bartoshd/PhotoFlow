"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Download,
  ExternalLink,
  GraduationCap,
  Images,
  Plus,
  School,
  Users,
} from "lucide-react";
import { createAlbumProjectAction } from "@/app/actions/albums";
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
import { Textarea } from "@/components/ui/textarea";
import { formatDateUk } from "@/lib/utils";

export interface AlbumProjectCardRow {
  id: string;
  classToken: string;
  title: string;
  schoolName: string | null;
  className: string | null;
  deadline: string | null;
  maxPortraitsPerChild: number;
  maxCommonLikes: number;
  shoot: { id: string; title: string } | null;
  client: { id: string; name: string; companyName: string | null } | null;
  studentsTotal: number;
  studentsConfirmed: number;
  commonPhotosCount: number;
  individualPhotosCount: number;
  totalVotes: number;
}

export function AlbumsListWorkspace({
  projects,
  clients,
  shoots,
}: {
  projects: AlbumProjectCardRow[];
  clients: Array<{ id: string; name: string; companyName: string | null }>;
  shoots: Array<{ id: string; title: string; shootType: string | null }>;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [className, setClassName] = useState("");
  const [clientId, setClientId] = useState<string>("none");
  const [shootId, setShootId] = useState<string>("none");
  const [maxPortraits, setMaxPortraits] = useState("4");
  const [maxCommonLikes, setMaxCommonLikes] = useState("15");
  const [deadline, setDeadline] = useState("");
  const [notes, setNotes] = useState("");

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createAlbumProjectAction({
        title,
        schoolName,
        className,
        clientId: clientId === "none" ? undefined : clientId,
        shootId: shootId === "none" ? undefined : shootId,
        maxPortraitsPerChild: Number(maxPortraits) || 4,
        maxCommonLikes: Number(maxCommonLikes) || 15,
        allowDownload: true,
        deadline: deadline || undefined,
        notes,
      });

      if (!res.ok || !res.data?.id) {
        setError(res.ok ? "Помилка створення" : res.error);
        return;
      }

      setOpen(false);
      router.push(`/albums/${res.data.id}`);
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
            Школи · садки · випускні класи
          </p>
          <h1 className="font-display text-2xl font-light tracking-tight sm:text-3xl">
            Випускні альбоми
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Окремі приватні кабінети портретів для кожного учня за PIN-кодом та спільне голосування класу.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              <span>Новий клас / альбом</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Створити проєкт випускного альбому</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              {error ? (
                <div className="border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {error}
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="alb-title">Назва проєкту *</Label>
                <Input
                  id="alb-title"
                  placeholder="Напр. 11-А клас · Гімназія №5 (2026)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="alb-school">Школа / садок</Label>
                  <Input
                    id="alb-school"
                    placeholder="Ліцей №1 / Садок Сонечко"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="alb-class">Клас / група</Label>
                  <Input
                    id="alb-class"
                    placeholder="11-А / Старша група"
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Клієнт у CRM</Label>
                  <Select value={clientId} onValueChange={setClientId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Оберіть клієнта" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— Не прив’язано —</SelectItem>
                      {clients.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.companyName ? `${c.companyName} (${c.name})` : c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Пов’язана зйомка</Label>
                  <Select value={shootId} onValueChange={setShootId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Оберіть зйомку" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— Окремо без зйомки —</SelectItem>
                      {shoots.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.shootType === "Graduation" ? "🎓 " : ""}
                          {s.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="alb-max-portraits">Портретів / дитину</Label>
                  <Input
                    id="alb-max-portraits"
                    type="number"
                    min={1}
                    max={30}
                    value={maxPortraits}
                    onChange={(e) => setMaxPortraits(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="alb-max-likes">Ліміт спільних ❤️</Label>
                  <Input
                    id="alb-max-likes"
                    type="number"
                    min={1}
                    max={100}
                    value={maxCommonLikes}
                    onChange={(e) => setMaxCommonLikes(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="alb-deadline">Дедлайн вибору</Label>
                  <Input
                    id="alb-deadline"
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="alb-notes">Нотатки для себе / верстальника</Label>
                <Textarea
                  id="alb-notes"
                  rows={2}
                  placeholder="Напр. Пастельний дизайн книги, головний портрет без поля..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Скасувати
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Створення..." : "Створити та відкрити"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {projects.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <GraduationCap className="mb-3 h-10 w-10 text-muted-foreground" />
            <h2 className="font-display text-lg font-light">
              Ще немає жодного випускного проєкту
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Створіть перший клас: завантажте список учнів одним текстом, додайте їхні індивідуальні портрети та спільні фото для голосування батьків.
            </p>
            <Button className="mt-4 gap-2" onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" />
              <span>Створити перший альбом</span>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => {
            const pct =
              p.studentsTotal > 0
                ? Math.round((p.studentsConfirmed / p.studentsTotal) * 100)
                : 0;
            return (
              <Card key={p.id} className="flex flex-col justify-between">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="truncate font-display text-lg font-light">
                        <Link href={`/albums/${p.id}`} className="hover:underline">
                          {p.title}
                        </Link>
                      </CardTitle>
                      {p.schoolName || p.className ? (
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <School className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            {[p.schoolName, p.className].filter(Boolean).join(" · ")}
                          </span>
                        </p>
                      ) : null}
                    </div>
                    <Badge variant={pct === 100 && p.studentsTotal > 0 ? "default" : "secondary"}>
                      {p.studentsConfirmed}/{p.studentsTotal} готово
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  {/* Progress bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Підтвердження батьків</span>
                      <span className="font-mono">{pct}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-muted">
                      <div
                        className="h-1.5 bg-primary transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Stats */}
                  <div className="grid grid-cols-3 gap-2 border bg-muted/30 p-2.5 text-center text-xs">
                    <div>
                      <p className="text-muted-foreground">Учнів</p>
                      <p className="mt-0.5 flex items-center justify-center gap-1 font-medium">
                        <Users className="h-3.5 w-3.5 text-primary" />
                        <span>{p.studentsTotal}</span>
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Портретів</p>
                      <p className="mt-0.5 font-medium">{p.individualPhotosCount}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Спільні / ❤️</p>
                      <p className="mt-0.5 flex items-center justify-center gap-1 font-medium">
                        <Images className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>
                          {p.commonPhotosCount} ({p.totalVotes})
                        </span>
                      </p>
                    </div>
                  </div>

                  {p.deadline || p.shoot || p.client ? (
                    <div className="space-y-1 text-xs text-muted-foreground">
                      {p.deadline ? (
                        <p className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5" />
                          <span>Дедлайн: {formatDateUk(p.deadline)}</span>
                        </p>
                      ) : null}
                      {p.shoot ? (
                        <p className="truncate">
                          Зйомка:{" "}
                          <Link
                            href={`/shoots/${p.shoot.id}`}
                            className="font-medium text-foreground underline"
                          >
                            {p.shoot.title}
                          </Link>
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                    <Button asChild size="sm" className="flex-1 gap-1.5">
                      <Link href={`/albums/${p.id}`}>
                        <span>Керувати</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                    <CopyLinkButton
                      path={`/s/album/${p.classToken}`}
                      label="Лінк класу"
                      variant="outline"
                    />
                    <Button asChild variant="outline" size="icon" title="Відкрити портал класу">
                      <Link href={`/s/album/${p.classToken}`} target="_blank">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                    <Button asChild variant="outline" size="icon" title="Експорт Excel для верстки">
                      <a href={`/api/export/album/${p.id}`}>
                        <Download className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
