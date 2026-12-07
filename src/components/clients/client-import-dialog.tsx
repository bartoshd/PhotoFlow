"use client";

import { useState, useTransition } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import {
  commitClientImportAction,
  previewClientImportAction,
  type ClientImportPreview,
  type ClientImportSummary,
} from "@/app/actions/client-import";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { uk } from "@/lib/i18n/uk";

export function ClientImportDialog({ trigger }: { trigger: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [duplicateMode, setDuplicateMode] = useState<"skip" | "update">("skip");
  const [preview, setPreview] = useState<ClientImportPreview | null>(null);
  const [summary, setSummary] = useState<ClientImportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function resetState() {
    setPreview(null);
    setSummary(null);
    setError(null);
  }

  function handlePreview(formData: FormData) {
    setError(null);
    setSummary(null);
    startTransition(async () => {
      const res = await previewClientImportAction(formData);
      if (!res.ok) {
        setError(res.error);
        setPreview(null);
        return;
      }
      setPreview(res.data ?? null);
    });
  }

  function handleCommit() {
    if (!preview || preview.validRows.length === 0) return;
    setError(null);
    startTransition(async () => {
      const payload = preview.validRows.map((r) => ({
        type: r.type,
        name: r.name,
        companyName: r.companyName ?? undefined,
        billingAddress: r.billingAddress ?? undefined,
        email: r.email ?? undefined,
        phone: r.phone ?? undefined,
        telegram: r.telegram ?? undefined,
        instagram: r.instagram ?? undefined,
        notes: r.notes ?? undefined,
      }));
      const res = await commitClientImportAction(
        JSON.stringify(payload),
        duplicateMode
      );
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSummary(res.data ?? null);
      setPreview(null);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) resetState();
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
            <span>{uk.clientsExcel.modalTitle}</span>
          </DialogTitle>
          <DialogDescription>{uk.clientsExcel.modalHint}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border bg-zinc-50/70 px-3 py-2.5 text-xs">
            <span className="text-muted-foreground">
              Потрібен приклад структури колонок?
            </span>
            <Button asChild variant="outline" size="sm" className="h-7 gap-1.5 text-xs">
              <a href="/api/export/clients?template=1" download>
                <Download className="h-3.5 w-3.5" />
                <span>{uk.clientsExcel.downloadTemplate}</span>
              </a>
            </Button>
          </div>

          <form action={handlePreview} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="clients-import-file">Файл (.xlsx або .csv)</Label>
              <input
                id="clients-import-file"
                name="file"
                type="file"
                accept=".xlsx,.csv"
                required
                className="block w-full cursor-pointer rounded-md border bg-background px-3 py-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-zinc-900 file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-white hover:file:bg-zinc-800"
              />
            </div>

            <div className="space-y-1.5">
              <Label>{uk.clientsExcel.duplicateModeLabel}</Label>
              <Select
                value={duplicateMode}
                onValueChange={(v) => setDuplicateMode(v as "skip" | "update")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="skip">
                    {uk.clientsExcel.skipDuplicates}
                  </SelectItem>
                  <SelectItem value="update">
                    {uk.clientsExcel.updateExisting}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button
              type="submit"
              variant="secondary"
              className="w-full gap-2"
              disabled={isPending}
            >
              <Upload className="h-4 w-4" />
              <span>
                {isPending ? uk.common.loading : uk.clientsExcel.previewButton}
              </span>
            </Button>
          </form>

          {error ? (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          ) : null}

          {preview ? (
            <div className="space-y-3 rounded-lg border p-3.5 text-sm">
              <p className="font-semibold">
                Попередній перегляд (всього рядків: {preview.totalRows})
              </p>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded bg-emerald-50 p-2 text-emerald-800">
                  <p className="text-lg font-bold">{preview.toCreateCount}</p>
                  <p>Нових</p>
                </div>
                <div className="rounded bg-sky-50 p-2 text-sky-800">
                  <p className="text-lg font-bold">
                    {preview.existingMatchCount}
                  </p>
                  <p>
                    {duplicateMode === "update" ? "До оновлення" : "Дублікатів"}
                  </p>
                </div>
                <div className="rounded bg-rose-50 p-2 text-rose-800">
                  <p className="text-lg font-bold">{preview.errors.length}</p>
                  <p>Помилок</p>
                </div>
              </div>

              {preview.errors.length > 0 ? (
                <div className="max-h-36 overflow-y-auto rounded border bg-rose-50/40 p-2 text-xs text-rose-800">
                  {preview.errors.map((err) => (
                    <p key={`${err.rowNumber}-${err.error}`}>
                      Рядок {err.rowNumber}: {err.error}
                    </p>
                  ))}
                </div>
              ) : null}

              {preview.validRows.length > 0 ? (
                <Button
                  type="button"
                  onClick={handleCommit}
                  disabled={isPending}
                  className="w-full"
                >
                  {isPending
                    ? uk.common.saving
                    : `${uk.clientsExcel.commitButton} (${preview.validRows.length})`}
                </Button>
              ) : null}
            </div>
          ) : null}

          {summary ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
              <p className="font-semibold">Імпорт завершено!</p>
              <p className="mt-1 text-xs">
                Створено: <strong>{summary.created}</strong> • Оновлено:{" "}
                <strong>{summary.updated}</strong> • Пропущено:{" "}
                <strong>{summary.skipped}</strong>
              </p>
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
          >
            Закрити
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
