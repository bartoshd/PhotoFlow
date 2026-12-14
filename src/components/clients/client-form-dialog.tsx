"use client";

import { useState, useTransition } from "react";
import type { ClientType } from "@prisma/client";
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
  tags?: string[];
  notes: string | null;
}

export function ClientFormDialog({
  client,
  trigger,
  defaultOpen = false,
}: {
  client?: ClientFormValues;
  trigger: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [type, setType] = useState<ClientType>(client?.type ?? "INDIVIDUAL");
  const [tagsInput, setTagsInput] = useState<string>(
    (client?.tags ?? []).join(", ")
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const isEdit = Boolean(client?.id);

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
