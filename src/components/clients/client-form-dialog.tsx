"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import type { ClientType } from "@prisma/client";
import { AlertTriangle } from "lucide-react";
import { createClientAction, updateClientAction } from "@/app/actions/clients";
import { LANGUAGE_OPTIONS, TAG_PRESETS } from "@/components/shared/crm-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  normalizeEmailKey,
  normalizeNameKey,
  normalizePhoneDigits,
  normalizeSocialHandle,
  type DedupCandidateClient,
} from "@/lib/client-dedup";
import { uk } from "@/lib/i18n/uk";
import { toDateInputValue } from "@/lib/utils";

export interface ClientFormValues {
  id?: string;
  type: ClientType;
  name: string;
  companyName: string | null;
  billingAddress: string | null;
  email: string | null;
  phone: string | null;
  whatsapp?: string | null;
  telegram: string | null;
  instagram: string | null;
  facebook?: string | null;
  avatarUrl?: string | null;
  language?: string | null;
  birthDate?: string | null;
  followUpAt?: string | null;
  followUpNote?: string | null;
  portfolioConsent?: boolean;
  tags?: string[];
  notes: string | null;
}

export function ClientFormDialog({
  client,
  existingClients = [],
  trigger,
  defaultOpen = false,
}: {
  client?: ClientFormValues;
  existingClients?: DedupCandidateClient[];
  trigger: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [type, setType] = useState<ClientType>(client?.type ?? "INDIVIDUAL");
  const [tagsInput, setTagsInput] = useState<string>(
    (client?.tags ?? []).join(", ")
  );
  const [portfolioConsent, setPortfolioConsent] = useState<boolean>(
    client?.portfolioConsent ?? false
  );
  const [draftName, setDraftName] = useState(client?.name ?? "");
  const [draftPhone, setDraftPhone] = useState(client?.phone ?? "");
  const [draftEmail, setDraftEmail] = useState(client?.email ?? "");
  const [draftIg, setDraftIg] = useState(client?.instagram ?? "");
  const [draftTg, setDraftTg] = useState(client?.telegram ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const isEdit = Boolean(client?.id);

  const possibleMatches = useMemo(() => {
    if (isEdit || existingClients.length === 0) return [];
    const nName = normalizeNameKey(draftName);
    const nPhone = normalizePhoneDigits(draftPhone);
    const nEmail = normalizeEmailKey(draftEmail);
    const nIg = normalizeSocialHandle(draftIg);
    const nTg = normalizeSocialHandle(draftTg);
    if (!nName && !nPhone && !nEmail && !nIg && !nTg) return [];

    return existingClients
      .filter((c) => {
        if (nPhone && (normalizePhoneDigits(c.phone) === nPhone || normalizePhoneDigits(c.whatsapp) === nPhone)) {
          return true;
        }
        if (nEmail && normalizeEmailKey(c.email) === nEmail) return true;
        if (nIg && normalizeSocialHandle(c.instagram) === nIg) return true;
        if (nTg && normalizeSocialHandle(c.telegram) === nTg) return true;
        if (nName && normalizeNameKey(c.name) === nName) return true;
        return false;
      })
      .slice(0, 3);
  }, [isEdit, existingClients, draftName, draftPhone, draftEmail, draftIg, draftTg]);

  function togglePresetTag(preset: string) {
    const current = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const exists = current.some((t) => t.toLowerCase() === preset.toLowerCase());
    const next = exists
      ? current.filter((t) => t.toLowerCase() !== preset.toLowerCase())
      : [...current, preset];
    setTagsInput(next.join(", "));
  }

  function handleSubmit(formData: FormData) {
    setError(null);
    formData.set("type", type);
    formData.set("tags", tagsInput);
    formData.set("portfolioConsent", String(portfolioConsent));

    startTransition(async () => {
      const res =
        isEdit && client?.id
          ? await updateClientAction(client.id, formData)
          : await createClientAction(formData);

      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      if (defaultOpen && typeof window !== "undefined") {
        window.history.replaceState(null, "", "/clients");
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next && defaultOpen && typeof window !== "undefined") {
          window.history.replaceState(null, "", "/clients");
        }
        if (next) {
          setType(client?.type ?? "INDIVIDUAL");
          setTagsInput((client?.tags ?? []).join(", "));
          setPortfolioConsent(client?.portfolioConsent ?? false);
          setDraftName(client?.name ?? "");
          setDraftPhone(client?.phone ?? "");
          setDraftEmail(client?.email ?? "");
          setDraftIg(client?.instagram ?? "");
          setDraftTg(client?.telegram ?? "");
          setError(null);
        }
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? uk.clients.editClient : uk.clients.addClient}
          </DialogTitle>
        </DialogHeader>

        <form action={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>{uk.clients.fields.type}</Label>
              <Select
                value={type}
                onValueChange={(v) => setType(v as ClientType)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="INDIVIDUAL">
                    {uk.clients.types.INDIVIDUAL}
                  </SelectItem>
                  <SelectItem value="COMPANY">
                    {uk.clients.types.COMPANY}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="client-name">{uk.clients.fields.name} *</Label>
              <Input
                id="client-name"
                name="name"
                required
                defaultValue={client?.name ?? ""}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Олена Коваленко"
              />
            </div>
          </div>

          {type === "COMPANY" ? (
            <div className="grid grid-cols-1 gap-4 rounded-lg border bg-muted/40 p-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="client-company">
                  {uk.clients.fields.companyName}
                </Label>
                <Input
                  id="client-company"
                  name="companyName"
                  defaultValue={client?.companyName ?? ""}
                  placeholder="ТОВ «Агенція» / Studio GmbH"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="client-billing">
                  {uk.clients.fields.billingAddress}
                </Label>
                <Input
                  id="client-billing"
                  name="billingAddress"
                  defaultValue={client?.billingAddress ?? ""}
                  placeholder="вул. Хрещатик 1, Київ"
                />
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="client-phone">{uk.clients.fields.phone}</Label>
              <Input
                id="client-phone"
                name="phone"
                defaultValue={client?.phone ?? ""}
                onChange={(e) => setDraftPhone(e.target.value)}
                placeholder="+380 67 000 00 00"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="client-email">{uk.clients.fields.email}</Label>
              <Input
                id="client-email"
                name="email"
                type="email"
                defaultValue={client?.email ?? ""}
                onChange={(e) => setDraftEmail(e.target.value)}
                placeholder="client@example.com"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="client-telegram">
                {uk.clients.fields.telegram}
              </Label>
              <Input
                id="client-telegram"
                name="telegram"
                defaultValue={client?.telegram ?? ""}
                onChange={(e) => setDraftTg(e.target.value)}
                placeholder="@username"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="client-instagram">
                {uk.clients.fields.instagram}
              </Label>
              <Input
                id="client-instagram"
                name="instagram"
                defaultValue={client?.instagram ?? ""}
                onChange={(e) => setDraftIg(e.target.value)}
                placeholder="@instagram"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="client-whatsapp">WhatsApp</Label>
              <Input
                id="client-whatsapp"
                name="whatsapp"
                defaultValue={client?.whatsapp ?? ""}
                placeholder="+49 170 0000000"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="client-facebook">Facebook</Label>
              <Input
                id="client-facebook"
                name="facebook"
                defaultValue={client?.facebook ?? ""}
                placeholder="https://facebook.com/... або username"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="client-language">Мова спілкування</Label>
              <Input
                id="client-language"
                name="language"
                list="client-language-presets"
                defaultValue={client?.language ?? ""}
                placeholder="Українська / Deutsch / English"
              />
              <datalist id="client-language-presets">
                {LANGUAGE_OPTIONS.map((lang) => (
                  <option key={lang} value={lang} />
                ))}
              </datalist>
            </div>
            <div className="space-y-2">
              <Label htmlFor="client-tags">Теги (через кому)</Label>
              <Input
                id="client-tags"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="VIP, Весілля, Кельн"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="client-birthday">День народження</Label>
              <Input
                id="client-birthday"
                name="birthDate"
                type="date"
                defaultValue={toDateInputValue(client?.birthDate)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="client-followup">Нагадати звʼязатися</Label>
              <Input
                id="client-followup"
                name="followUpAt"
                type="date"
                defaultValue={toDateInputValue(client?.followUpAt)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="client-followup-note">Примітка нагадування</Label>
              <Input
                id="client-followup-note"
                name="followUpNote"
                defaultValue={client?.followUpNote ?? ""}
                placeholder="Запропонувати осінню зйомку"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="client-avatar">
              URL аватарки (опціонально — підтягується з IG/FB)
            </Label>
            <Input
              id="client-avatar"
              name="avatarUrl"
              defaultValue={client?.avatarUrl ?? ""}
              placeholder="https://..."
              className="text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {TAG_PRESETS.map((preset) => {
              const active = tagsInput
                .split(",")
                .map((t) => t.trim().toLowerCase())
                .includes(preset.toLowerCase());
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => togglePresetTag(preset)}
                >
                  <Badge
                    variant={active ? "default" : "outline"}
                    className="cursor-pointer text-[11px]"
                  >
                    #{preset}
                  </Badge>
                </button>
              );
            })}
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-[6px] border bg-muted/30 px-3 py-2 text-xs">
            <input
              type="checkbox"
              checked={portfolioConsent}
              onChange={(e) => setPortfolioConsent(e.target.checked)}
              className="h-4 w-4 rounded border-border"
            />
            <span>
              DSGVO / KUG §22: клієнт надав згоду на публікацію кадрів у портфоліо
            </span>
          </label>

          {possibleMatches.length > 0 ? (
            <div className="space-y-1 rounded-[6px] border border-[var(--brand-orange-text)]/40 bg-secondary/70 p-2.5 text-xs">
              <p className="flex items-center gap-1.5 font-medium text-[var(--brand-orange-text)]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>У базі вже є схожий клієнт:</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {possibleMatches.map((m) => (
                  <Link
                    key={m.id}
                    href={`/clients/${m.id}`}
                    className="underline hover:text-[var(--brand-orange-text)]"
                  >
                    {m.name}
                    {m.companyName ? ` (${m.companyName})` : ""}
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="client-notes">{uk.clients.fields.notes}</Label>
            <Textarea
              id="client-notes"
              name="notes"
              rows={3}
              defaultValue={client?.notes ?? ""}
              placeholder="Особливості співпраці, побажання, реквізити..."
            />
          </div>

          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              {uk.common.cancel}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? uk.common.saving : uk.common.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
