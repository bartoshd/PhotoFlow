"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRightLeft,
  Check,
  CheckCircle2,
  Copy,
  PauseCircle,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  approveStudioAction,
  createStudioManualAction,
  deleteStudioAction,
  suspendStudioAction,
  switchActiveStudioAction,
  updateStudioMetaAction,
} from "@/app/actions/superadmin";
import { TimezoneSelect } from "@/components/shared/timezone-select";
import { PASSWORD_MIN_LENGTH, generateStrongPassword } from "@/lib/password-policy";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface SuperAdminStudioRow {
  id: string;
  slug: string;
  name: string;
  ownerName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  status: "PENDING" | "APPROVED" | "SUSPENDED";
  plan: string;
  notes: string | null;
  approvedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  timezone: string;
  hasTelegramChat: boolean;
  counts: {
    clients: number;
    leads: number;
    shoots: number;
    albumProjects: number;
  };
  users: Array<{
    id: string;
    email: string;
    name: string;
    role: string;
    isActive: boolean;
    lastLoginAt: string | null;
  }>;
}

const STATUS_BADGE: Record<SuperAdminStudioRow["status"], { label: string; className: string }> = {
  PENDING: {
    label: "Очікує аппруву",
    className: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  APPROVED: {
    label: "Активна",
    className: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  SUSPENDED: {
    label: "Призупинено",
    className: "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300",
  },
};

function formatShortDate(iso: string | null): string {
  if (!iso) return "Безстроково";
  try {
    return new Date(iso).toLocaleDateString("uk-UA", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

export function SuperAdminWorkspace({
  studios,
  activeStudioId,
}: {
  studios: SuperAdminStudioRow[];
  activeStudioId: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | SuperAdminStudioRow["status"]>("ALL");
  const [copiedRegLink, setCopiedRegLink] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editingStudio, setEditingStudio] = useState<SuperAdminStudioRow | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [manualPassword, setManualPassword] = useState("");

  const filtered = studios.filter((s) => {
    if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.slug.toLowerCase().includes(q) ||
      (s.ownerName || "").toLowerCase().includes(q) ||
      (s.contactEmail || "").toLowerCase().includes(q)
    );
  });

  const pendingCount = studios.filter((s) => s.status === "PENDING").length;
  const approvedCount = studios.filter((s) => s.status === "APPROVED").length;
  const suspendedCount = studios.filter((s) => s.status === "SUSPENDED").length;

  function copyRegisterUrl() {
    const url = `${window.location.origin}/register`;
    navigator.clipboard.writeText(url);
    setCopiedRegLink(true);
    setTimeout(() => setCopiedRegLink(false), 2000);
  }

  function handleApprove(studioId: string) {
    setErrorMsg(null);
    startTransition(async () => {
      const res = await approveStudioAction(studioId);
      if (!res.ok) setErrorMsg(res.error);
      router.refresh();
    });
  }

  function handleSuspend(studioId: string) {
    setErrorMsg(null);
    startTransition(async () => {
      const res = await suspendStudioAction(studioId);
      if (!res.ok) setErrorMsg(res.error);
      router.refresh();
    });
  }

  function handleDelete(studio: SuperAdminStudioRow) {
    if (
      !window.confirm(
        `Видалити студію "${studio.name}" та ВСІ її дані (клієнтів, зйомки, фінанси, альбоми)? Цю дію неможливо скасувати.`
      )
    ) {
      return;
    }
    setErrorMsg(null);
    startTransition(async () => {
      const res = await deleteStudioAction(studio.id);
      if (!res.ok) setErrorMsg(res.error);
      router.refresh();
    });
  }

  function handleSwitchStudio(studioId: string) {
    startTransition(async () => {
      await switchActiveStudioAction(studioId);
    });
  }

  function handleSaveMeta(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setErrorMsg(null);
    startTransition(async () => {
      const res = await updateStudioMetaAction(formData);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setEditingStudio(null);
      router.refresh();
    });
  }

  function handleCreateStudio(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setErrorMsg(null);
    startTransition(async () => {
      const res = await createStudioManualAction(formData);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      setCreateOpen(false);
      setManualPassword("");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <h1 className="text-2xl font-light tracking-tight">Консоль SuperAdmin</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Керування підключеними фотостудіями, аппрув заявок після оплати, тарифи та доступ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" className="gap-2" onClick={copyRegisterUrl}>
            {copiedRegLink ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
            {copiedRegLink ? "Посилання /register скопійовано" : "Посилання для реєстрації"}
          </Button>
          <Button type="button" className="gap-2" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Створити студію
          </Button>
        </div>
      </div>

      {errorMsg ? (
        <div className="border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
          {errorMsg}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border shadow-none">
          <CardHeader className="pb-2">
            <CardDescription>Усього студій</CardDescription>
            <CardTitle className="text-2xl font-normal">{studios.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border shadow-none">
          <CardHeader className="pb-2">
            <CardDescription>Очікують аппруву</CardDescription>
            <CardTitle className="text-2xl font-normal text-amber-600 dark:text-amber-400">
              {pendingCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border shadow-none">
          <CardHeader className="pb-2">
            <CardDescription>Активні (Approved)</CardDescription>
            <CardTitle className="text-2xl font-normal text-emerald-600 dark:text-emerald-400">
              {approvedCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border shadow-none">
          <CardHeader className="pb-2">
            <CardDescription>Призупинені</CardDescription>
            <CardTitle className="text-2xl font-normal text-muted-foreground">
              {suspendedCount}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Пошук по назві, slug, власнику чи email..."
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["ALL", "PENDING", "APPROVED", "SUSPENDED"] as const).map((st) => (
            <Button
              key={st}
              type="button"
              size="sm"
              variant={statusFilter === st ? "default" : "outline"}
              onClick={() => setStatusFilter(st)}
            >
              {st === "ALL"
                ? "Усі"
                : st === "PENDING"
                  ? `Заявки (${pendingCount})`
                  : st === "APPROVED"
                    ? `Активні (${approvedCount})`
                    : `Пауза (${suspendedCount})`}
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <Card className="border shadow-none">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Студій за вибраним фільтром не знайдено.
            </CardContent>
          </Card>
        ) : (
          filtered.map((studio) => {
            const stBadge = STATUS_BADGE[studio.status];
            const isCurrentWorkspace = studio.id === activeStudioId;

            return (
              <Card key={studio.id} className="border shadow-none">
                <CardContent className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-medium">{studio.name}</span>
                      <Badge variant="outline" className="font-mono text-[11px]">
                        /{studio.slug}
                      </Badge>
                      <Badge variant="outline" className={stBadge.className}>
                        {stBadge.label}
                      </Badge>
                      <Badge variant="secondary" className="text-[11px]">
                        {studio.plan}
                      </Badge>
                      {isCurrentWorkspace ? (
                        <Badge className="bg-primary text-primary-foreground text-[11px]">
                          Поточний простір
                        </Badge>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>Власник: {studio.ownerName || "—"}</span>
                      <span>Email: {studio.contactEmail || studio.users[0]?.email || "—"}</span>
                      {studio.contactPhone ? <span>Тел: {studio.contactPhone}</span> : null}
                      <span>TZ: {studio.timezone}</span>
                      <span>Діє до: {formatShortDate(studio.expiresAt)}</span>
                      <span>
                        Telegram:{" "}
                        {studio.hasTelegramChat || studio.id === "default"
                          ? "підключено"
                          : "не налаштовано"}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                      <span>Зйомок: {studio.counts.shoots}</span>
                      <span>Клієнтів: {studio.counts.clients}</span>
                      <span>Лідів: {studio.counts.leads}</span>
                      <span>Альбомів: {studio.counts.albumProjects}</span>
                      <span>Бріф: /s/brief?studio={studio.slug}</span>
                    </div>

                    {studio.notes ? (
                      <p className="border-l-2 border-primary/50 pl-2.5 text-xs text-muted-foreground">
                        {studio.notes}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {studio.status !== "APPROVED" ? (
                      <Button
                        type="button"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleApprove(studio.id)}
                        className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Аппрувити
                      </Button>
                    ) : null}

                    {studio.status === "APPROVED" && studio.id !== "default" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => handleSuspend(studio.id)}
                        className="gap-1.5"
                      >
                        <PauseCircle className="h-3.5 w-3.5" />
                        Призупинити
                      </Button>
                    ) : null}

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => handleSwitchStudio(studio.id)}
                      className="gap-1.5"
                    >
                      <ArrowRightLeft className="h-3.5 w-3.5" />
                      {isCurrentWorkspace ? "Відкрити дашборд" : "Увійти в простір"}
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => setEditingStudio(studio)}
                    >
                      Тариф / Нотатка
                    </Button>

                    {studio.id !== "default" ? (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={isPending}
                        onClick={() => handleDelete(studio)}
                        className="h-8 w-8 text-destructive hover:bg-destructive/10"
                        title="Видалити студію"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Edit Studio Meta Dialog */}
      <Dialog open={Boolean(editingStudio)} onOpenChange={(o) => !o && setEditingStudio(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Керування студією: {editingStudio?.name}</DialogTitle>
            <DialogDescription>
              Зміна статусу, плану підписки, дати закінчення доступу та нотаток оплати.
            </DialogDescription>
          </DialogHeader>
          {editingStudio ? (
            <form onSubmit={handleSaveMeta} className="space-y-4">
              <input type="hidden" name="studioId" value={editingStudio.id} />

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-status">Статус</Label>
                  <select
                    id="edit-status"
                    name="status"
                    defaultValue={editingStudio.status}
                    className="h-9 w-full border border-input bg-background px-3 text-sm"
                  >
                    <option value="PENDING">PENDING (Очікує)</option>
                    <option value="APPROVED">APPROVED (Активна)</option>
                    <option value="SUSPENDED">SUSPENDED (Пауза)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="edit-plan">Тарифний план</Label>
                  <select
                    id="edit-plan"
                    name="plan"
                    defaultValue={editingStudio.plan}
                    className="h-9 w-full border border-input bg-background px-3 text-sm"
                  >
                    <option value="TRIAL">TRIAL (Тест)</option>
                    <option value="PRO">PRO (Членський внесок)</option>
                    <option value="PARTNER">PARTNER (Дружня студія)</option>
                    <option value="FOUNDER">FOUNDER (Власник платформи)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-expiresAt">Діє до (опціонально — порожньо = безстроково)</Label>
                <Input
                  id="edit-expiresAt"
                  name="expiresAt"
                  type="date"
                  defaultValue={
                    editingStudio.expiresAt ? editingStudio.expiresAt.slice(0, 10) : ""
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-notes">Адмін-нотатки / оплата</Label>
                <Textarea
                  id="edit-notes"
                  name="notes"
                  rows={3}
                  defaultValue={editingStudio.notes ?? ""}
                  placeholder="Напр. Сплачено членський внесок за 3 місяці..."
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditingStudio(null)}>
                  Скасувати
                </Button>
                <Button type="submit" disabled={isPending}>
                  Зберегти зміни
                </Button>
              </div>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Manual Studio Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Створити нову фотостудію вручну</DialogTitle>
            <DialogDescription>
              Студія буде активована одразу (APPROVED) зі своїм ізольованим простором.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateStudio} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="new-studioName">Назва студії *</Label>
                <Input id="new-studioName" name="studioName" required placeholder="Kiev Frame Studio" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="new-slug">Slug (латиницею) *</Label>
                <Input id="new-slug" name="slug" required placeholder="kiev-frame" />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="new-ownerName">Ім’я власника *</Label>
                <Input id="new-ownerName" name="ownerName" required placeholder="Андрій" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="new-email">Email для входу *</Label>
                <Input id="new-email" name="email" type="email" required placeholder="studio@domain.com" />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="new-password">Тимчасовий пароль *</Label>
                  <button
                    type="button"
                    onClick={() => setManualPassword(generateStrongPassword())}
                    className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                  >
                    <Sparkles className="h-3 w-3" />
                    Згенерувати
                  </button>
                </div>
                <Input
                  id="new-password"
                  name="password"
                  type="text"
                  value={manualPassword}
                  onChange={(e) => setManualPassword(e.target.value)}
                  placeholder="Мін. 10 симв., A-z, 0-9, !@#"
                  required
                  minLength={PASSWORD_MIN_LENGTH}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="new-timezone">Часовий пояс</Label>
                <TimezoneSelect
                  id="new-timezone"
                  name="digestTimezone"
                  defaultValue="Europe/Kyiv"
                  className="h-9"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="new-plan">Тариф</Label>
                <select
                  id="new-plan"
                  name="plan"
                  defaultValue="PARTNER"
                  className="h-9 w-full border border-input bg-background px-3 text-sm"
                >
                  <option value="TRIAL">TRIAL</option>
                  <option value="PRO">PRO</option>
                  <option value="PARTNER">PARTNER</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="new-expiresAt">Діє до (опц.)</Label>
                <Input id="new-expiresAt" name="expiresAt" type="date" />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="new-notes">Нотатки</Label>
              <Input id="new-notes" name="notes" placeholder="Домовленості / оплата" />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Скасувати
              </Button>
              <Button type="submit" disabled={isPending}>
                Створити студію
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
