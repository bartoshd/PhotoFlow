"use client";

import { useState } from "react";
import { Check, Copy, FileSpreadsheet, RefreshCw } from "lucide-react";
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
import { buildGoogleAppsScriptTemplate } from "@/lib/google-sheets-template";
import { formatDateTimeUk } from "@/lib/utils";

export function GoogleSheetsDialog({ trigger }: { trigger: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [webAppUrl, setWebAppUrl] = useState("");
  const [syncSecret, setSyncSecret] = useState("");
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function loadConfig() {
    try {
      const res = await fetch("/api/integrations/google-sheets", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        enabled: boolean;
        webAppUrl: string;
        syncSecret: string;
        lastSyncAt: string | null;
      };
      setEnabled(data.enabled);
      setWebAppUrl(data.webAppUrl);
      setSyncSecret(data.syncSecret);
      setLastSyncAt(data.lastSyncAt);
    } catch {
      // ignore
    }
  }

  async function handleCopyScript() {
    const appOrigin =
      typeof window !== "undefined" ? window.location.origin : "https://photoflow-xi.vercel.app";
    const script = buildGoogleAppsScriptTemplate(appOrigin, syncSecret);
    await navigator.clipboard.writeText(script);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleSave() {
    setBusy("save");
    setNotice(null);
    try {
      const res = await fetch("/api/integrations/google-sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_config",
          enabled,
          webAppUrl,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setNotice({ type: "err", text: data.error || "Помилка збереження" });
      } else {
        setNotice({ type: "ok", text: "Налаштування 2-сторонньої синхронізації збережено." });
      }
    } catch {
      setNotice({ type: "err", text: "Мережева помилка" });
    } finally {
      setBusy(null);
    }
  }

  async function handlePushAll() {
    setBusy("push");
    setNotice(null);
    try {
      const res = await fetch("/api/integrations/google-sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "push_all" }),
      });
      const data = (await res.json()) as { ok?: boolean; count?: number; error?: string };
      if (!res.ok || !data.ok) {
        setNotice({ type: "err", text: data.error || "Помилка синхронізації" });
      } else {
        setNotice({
          type: "ok",
          text: `Синхронізовано клієнтів у Google Таблицю: ${data.count ?? 0}.`,
        });
        await loadConfig();
      }
    } catch {
      setNotice({ type: "err", text: "Мережева помилка" });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setNotice(null);
          void loadConfig();
        }
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
            <span>Двостороння синхронізація Google Sheets</span>
          </DialogTitle>
          <DialogDescription>
            Редагування в Google Таблиці миттєво оновлюють PhotoFlow, а зміни клієнтів і LTV у PhotoFlow одразу записуються в таблицю.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 p-3">
            <div className="space-y-0.5 text-xs">
              <p className="font-medium text-foreground">
                Крок 1. Скопіюйте готовий Apps Script
              </p>
              <p className="text-muted-foreground">
                У Google Таблиці: <b>Розширення → Apps Script</b> → вставте код → збережіть → оновіть таблицю і запустіть меню <b>PhotoFlow</b>.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!syncSecret}
              onClick={() => void handleCopyScript()}
              className="gap-1.5"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copied ? "Код скопійовано!" : "Скопіювати Code.gs"}</span>
            </Button>
          </div>

          <div className="space-y-2">
            <Label htmlFor="gs-webapp-url">
              Крок 2. URL розгорнутого Веб-додатка (Apps Script Deploy URL)
            </Label>
            <Input
              id="gs-webapp-url"
              value={webAppUrl}
              onChange={(e) => setWebAppUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="font-mono text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-300"
              />
              <span>Увімкнути авто-синхронізацію CRM → Google Таблиця</span>
            </label>
            {lastSyncAt ? (
              <Badge variant="outline" className="text-[11px]">
                Останній синк: {formatDateTimeUk(lastSyncAt)}
              </Badge>
            ) : null}
          </div>

          {notice ? (
            <p
              className={
                notice.type === "ok"
                  ? "text-xs text-emerald-700 dark:text-emerald-400"
                  : "text-xs text-destructive"
              }
            >
              {notice.text}
            </p>
          ) : null}
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
          <Button
            type="button"
            variant="outline"
            disabled={busy !== null || !webAppUrl.trim()}
            onClick={() => void handlePushAll()}
            className="gap-1.5"
          >
            <RefreshCw className={`h-4 w-4 ${busy === "push" ? "animate-spin" : ""}`} />
            <span>{busy === "push" ? "Синхронізація..." : "Вивантажити всю базу зараз"}</span>
          </Button>

          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Закрити
            </Button>
            <Button
              type="button"
              disabled={busy !== null}
              onClick={() => void handleSave()}
            >
              {busy === "save" ? "Збереження..." : "Зберегти"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
