"use client";

import { useMemo, useState, useTransition } from "react";
import {
  Contact,
  Download,
  FileSpreadsheet,
  MessageSquareText,
  Search,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  commitSmartClientImportAction,
  extractTableForMappingAction,
  previewMappedTableImportAction,
  previewScatteredTextImportAction,
  previewVCardImportAction,
  type ClientImportSummary,
  type ExtractedTablePreview,
  type SmartImportPreviewRow,
} from "@/app/actions/client-import";
import type { ImportFieldKey } from "@/lib/clients-excel";
import { Badge } from "@/components/ui/badge";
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
import { cn } from "@/lib/utils";

type ImportTab = "vcf" | "text" | "table";

const FIELD_OPTIONS: { value: ImportFieldKey | "ignore"; label: string }[] = [
  { value: "ignore", label: "— Ігнорувати —" },
  { value: "name", label: "Ім’я клієнта *" },
  { value: "phone", label: "Телефон" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "email", label: "Email" },
  { value: "instagram", label: "Instagram" },
  { value: "telegram", label: "Telegram" },
  { value: "facebook", label: "Facebook" },
  { value: "language", label: "Мова спілкування" },
  { value: "tags", label: "Теги (через кому)" },
  { value: "companyName", label: "Компанія" },
  { value: "type", label: "Тип (B2C/B2B)" },
  { value: "billingAddress", label: "Адреса" },
  { value: "notes", label: "Нотатки" },
  { value: "shootTitle", label: "Зйомка: назва" },
  { value: "shootDate", label: "Зйомка: дата" },
  { value: "shootPrice", label: "Зйомка: сума (LTV)" },
  { value: "shootCurrency", label: "Зйомка: валюта" },
];

export function ClientImportDialog({ trigger }: { trigger: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<ImportTab>("vcf");
  const [rows, setRows] = useState<SmartImportPreviewRow[]>([]);
  const [rowSearch, setRowSearch] = useState("");
  const [duplicateMode, setDuplicateMode] = useState<"skip" | "update">("skip");
  const [createShoots, setCreateShoots] = useState(true);
  const [rawText, setRawText] = useState("");
  const [pastedTable, setPastedTable] = useState("");
  const [tableExtract, setTableExtract] = useState<ExtractedTablePreview | null>(null);
  const [mapping, setMapping] = useState<Record<number, ImportFieldKey | "ignore">>({});
  const [summary, setSummary] = useState<ClientImportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function resetAll() {
    setRows([]);
    setRowSearch("");
    setTableExtract(null);
    setMapping({});
    setSummary(null);
    setError(null);
  }

  const selectedRows = useMemo(() => rows.filter((r) => r.selected), [rows]);

  const filteredPreviewRows = useMemo(() => {
    const q = rowSearch.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.name, r.phone, r.email, r.instagram, r.telegram, r.notes]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(q))
    );
  }, [rows, rowSearch]);

  function handleVcfUpload(file: File | undefined) {
    if (!file) return;
    setError(null);
    setSummary(null);
    const fd = new FormData();
    fd.append("file", file);
    startTransition(async () => {
      const res = await previewVCardImportAction(fd);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (!res.data) return;
      setRows(res.data.rows);
    });
  }

  function handleParseText() {
    setError(null);
    setSummary(null);
    startTransition(async () => {
      const res = await previewScatteredTextImportAction(rawText);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (!res.data) return;
      setRows(res.data.rows);
    });
  }

  function handleExtractTable(formData: FormData) {
    setError(null);
    setSummary(null);
    startTransition(async () => {
      const res = await extractTableForMappingAction(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (!res.data) return;
      setTableExtract(res.data);
      setMapping(res.data.defaultMapping);
      setRows([]);
    });
  }

  function handleApplyTableMapping() {
    if (!tableExtract) return;
    setError(null);
    startTransition(async () => {
      const res = await previewMappedTableImportAction({
        matrixJson: JSON.stringify(tableExtract.matrix),
        mappingJson: JSON.stringify(mapping),
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (!res.data) return;
      setRows(res.data.rows);
    });
  }

  function handleCommit() {
    if (selectedRows.length === 0) return;
    setError(null);
    startTransition(async () => {
      const payload = selectedRows.map((r) => ({
        type: r.type,
        name: r.name,
        companyName: r.companyName ?? undefined,
        billingAddress: r.billingAddress ?? undefined,
        email: r.email ?? undefined,
        phone: r.phone ?? undefined,
        whatsapp: r.whatsapp ?? undefined,
        telegram: r.telegram ?? undefined,
        instagram: r.instagram ?? undefined,
        facebook: r.facebook ?? undefined,
        language: r.language ?? undefined,
        tags: r.tags,
        notes: r.notes ?? undefined,
        shootTitle: r.shootTitle,
        shootDate: r.shootDate,
        shootPrice: r.shootPrice,
        shootCurrency: r.shootCurrency,
      }));
      const res = await commitSmartClientImportAction({
        rowsJson: JSON.stringify(payload),
        duplicateMode,
        createShoots,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (!res.data) return;
      setSummary(res.data);
      setRows([]);
      setTableExtract(null);
    });
  }

  function toggleRow(tempId: string) {
    setRows((prev) =>
      prev.map((r) => (r.tempId === tempId ? { ...r, selected: !r.selected } : r))
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) resetAll();
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            <span>Розумний імпорт бази та минулих зйомок</span>
          </DialogTitle>
          <DialogDescription>
            Перенесіть клієнтів із телефону (.vcf), переписок Instagram/Telegram або будь-якої таблиці Excel / Google Sheets разом з історією та LTV.
          </DialogDescription>
        </DialogHeader>

        {/* Source tabs */}
        <div className="grid grid-cols-3 gap-1.5 rounded-lg border bg-muted/50 p-1">
          {[
            { id: "vcf" as const, label: "Контакти (.vcf)", icon: Contact },
            { id: "text" as const, label: "IG / TG / Нотатки", icon: MessageSquareText },
            { id: "table" as const, label: "Таблиця / Sheets", icon: FileSpreadsheet },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  resetAll();
                }}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors sm:text-sm",
                  tab === item.id
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: vCard */}
        {tab === "vcf" ? (
          <div className="space-y-3 rounded-lg border bg-muted/30 p-3.5">
            <div className="space-y-1 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">
                Як експортувати контакти з телефону:
              </p>
              <p>
                • <b>iPhone / iCloud:</b> Контакти → обрати контакти або <i>contacts.google.com → Експорт → vCard (.vcf)</i>.
              </p>
              <p>
                • Після завантаження ви зможете позначити галочками лише потрібних клієнтів.
              </p>
            </div>
            <Input
              type="file"
              accept=".vcf,text/vcard"
              disabled={isPending}
              onChange={(e) => handleVcfUpload(e.target.files?.[0])}
            />
          </div>
        ) : null}

        {/* Tab 2: Scattered Text */}
        {tab === "text" ? (
          <div className="space-y-3 rounded-lg border bg-muted/30 p-3.5">
            <Label htmlFor="crm-scattered-text" className="text-xs">
              Вставте нотатки або рядки з Instagram / Telegram (по 1 клієнту на рядок або одним блоком):
            </Label>
            <Textarea
              id="crm-scattered-text"
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={`Олена Коваль @olena.ph +380501234567, Портрет у парку 15.05.2025 250 EUR #портрет\nІван Марченко tg:@ivan_m 0971112233, Весілля 1200 EUR #весілля #vip`}
              className="font-mono text-xs"
            />
            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                onClick={handleParseText}
                disabled={isPending || !rawText.trim()}
                className="gap-1.5"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{isPending ? "Розпізнавання..." : "Розпізнати клієнтів і зйомки"}</span>
              </Button>
            </div>
          </div>
        ) : null}

        {/* Tab 3: Flexible Table / Sheets */}
        {tab === "table" ? (
          <div className="space-y-3 rounded-lg border bg-muted/30 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">
                Завантажте будь-який <b>.xlsx / .csv</b> або вставте клітинки з Google Таблиць.
              </span>
              <a
                href="/api/export/clients?template=1"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Шаблон .xlsx</span>
              </a>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Файл .xlsx або .csv</Label>
                <Input
                  type="file"
                  accept=".xlsx,.csv,.tsv"
                  disabled={isPending}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const fd = new FormData();
                    fd.append("file", f);
                    handleExtractTable(fd);
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Або вставте таблицю (Ctrl+V з Sheets)</Label>
                <div className="flex gap-2">
                  <Textarea
                    rows={2}
                    value={pastedTable}
                    onChange={(e) => setPastedTable(e.target.value)}
                    placeholder="Ім'я&#9;Instagram&#9;Сума..."
                    className="font-mono text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isPending || !pastedTable.trim()}
                    onClick={() => {
                      const fd = new FormData();
                      fd.append("pastedText", pastedTable);
                      handleExtractTable(fd);
                    }}
                  >
                    Далі
                  </Button>
                </div>
              </div>
            </div>

            {tableExtract ? (
              <div className="space-y-2.5 rounded-md border bg-background p-3">
                <p className="text-xs font-medium">
                  Співставте колонки вашої таблиці ({tableExtract.matrix.length - 1} рядків):
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {tableExtract.headers.map((header, idx) => (
                    <div
                      key={`${header}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded border px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{header || `Колонка ${idx + 1}`}</p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {tableExtract.sampleRows[0]?.[idx] || "—"}
                        </p>
                      </div>
                      <select
                        value={mapping[idx] ?? "ignore"}
                        onChange={(e) =>
                          setMapping((prev) => ({
                            ...prev,
                            [idx]: e.target.value as ImportFieldKey | "ignore",
                          }))
                        }
                        className="h-8 rounded border border-input bg-background px-2 text-xs"
                      >
                        {FIELD_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleApplyTableMapping}
                    disabled={isPending}
                  >
                    Сформувати передперегляд
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Preview Table */}
        {rows.length > 0 ? (
          <div className="space-y-3 rounded-lg border p-3.5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Badge variant="default">Знайдено: {rows.length}</Badge>
                <Badge variant="secondary">Обрано: {selectedRows.length}</Badge>
                <button
                  type="button"
                  className="text-primary hover:underline"
                  onClick={() =>
                    setRows((prev) => prev.map((r) => ({ ...r, selected: !r.isMatch })))
                  }
                >
                  Обрати лише нових
                </button>
                <button
                  type="button"
                  className="text-primary hover:underline"
                  onClick={() =>
                    setRows((prev) => prev.map((r) => ({ ...r, selected: true })))
                  }
                >
                  Всі
                </button>
                <button
                  type="button"
                  className="text-muted-foreground hover:underline"
                  onClick={() =>
                    setRows((prev) => prev.map((r) => ({ ...r, selected: false })))
                  }
                >
                  Зняти всі
                </button>
              </div>
              <div className="relative w-full sm:w-52">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={rowSearch}
                  onChange={(e) => setRowSearch(e.target.value)}
                  placeholder="Фільтр у списку..."
                  className="h-7 pl-7 text-xs"
                />
              </div>
            </div>

            <div className="max-h-60 overflow-auto rounded border">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-muted">
                  <tr>
                    <th className="w-8 px-2 py-1.5" />
                    <th className="px-2 py-1.5">Ім’я</th>
                    <th className="px-2 py-1.5">Контакти</th>
                    <th className="px-2 py-1.5">Зйомка / LTV</th>
                    <th className="px-2 py-1.5">Статус</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredPreviewRows.map((row) => (
                    <tr
                      key={row.tempId}
                      className="cursor-pointer hover:bg-muted/40"
                      onClick={() => toggleRow(row.tempId)}
                    >
                      <td className="px-2 py-1.5">
                        <input
                          type="checkbox"
                          checked={row.selected}
                          onChange={() => toggleRow(row.tempId)}
                          onClick={(e) => e.stopPropagation()}
                          className="h-3.5 w-3.5"
                        />
                      </td>
                      <td className="px-2 py-1.5 font-medium">{row.name}</td>
                      <td className="px-2 py-1.5 text-muted-foreground">
                        {[row.phone, row.instagram, row.telegram, row.email]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </td>
                      <td className="px-2 py-1.5">
                        {row.shootPrice !== null || row.shootDate || row.shootTitle ? (
                          <span>
                            {row.shootTitle || "Зйомка"}
                            {row.shootDate ? ` (${row.shootDate})` : ""}
                            {row.shootPrice !== null
                              ? ` · ${row.shootPrice} ${row.shootCurrency}`
                              : ""}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-2 py-1.5">
                        {row.isMatch ? (
                          <Badge variant="outline" className="text-[10px]">
                            Є в базі
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px]">
                            Новий
                          </Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Якщо контакт уже є в базі:</Label>
                <Select
                  value={duplicateMode}
                  onValueChange={(v) => setDuplicateMode(v as "skip" | "update")}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="skip">Пропустити дублікати</SelectItem>
                    <SelectItem value="update">Оновити контактні дані</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <label className="flex cursor-pointer items-center gap-2 pt-5 text-xs">
                <input
                  type="checkbox"
                  checked={createShoots}
                  onChange={(e) => setCreateShoots(e.target.checked)}
                  className="h-4 w-4 rounded"
                />
                <span>Створити минулі/планові зйомки (для збереження LTV)</span>
              </label>
            </div>
          </div>
        ) : null}

        {summary ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
            Імпорт завершено: створено клієнтів <b>{summary.created}</b>, оновлено{" "}
            <b>{summary.updated}</b>, пропущено дублів <b>{summary.skipped}</b>, додано зйомок{" "}
            <b>{summary.shootsCreated}</b>.
          </div>
        ) : null}

        {error ? (
          <p className="text-xs text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            Закрити
          </Button>
          {rows.length > 0 ? (
            <Button
              type="button"
              disabled={isPending || selectedRows.length === 0}
              onClick={handleCommit}
            >
              {isPending
                ? "Імпортування..."
                : `Імпортувати обрані (${selectedRows.length})`}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
