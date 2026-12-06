"use client";

import { useState, useTransition } from "react";
import type { ClientType } from "@prisma/client";
import { createClientAction, updateClientAction } from "@/app/actions/clients";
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

export interface ClientFormValues {
  id?: string;
  type: ClientType;
  name: string;
  companyName: string | null;
  billingAddress: string | null;
  email: string | null;
  phone: string | null;
  telegram: string | null;
  instagram: string | null;
  notes: string | null;
}

export function ClientFormDialog({
  client,
  trigger,
}: {
  client?: ClientFormValues;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<ClientType>(client?.type ?? "INDIVIDUAL");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const isEdit = Boolean(client?.id);

  function handleSubmit(formData: FormData) {
    setError(null);
    formData.set("type", type);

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
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setType(client?.type ?? "INDIVIDUAL");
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
            <div className="grid grid-cols-1 gap-4 rounded-lg border bg-zinc-50/70 p-3 sm:grid-cols-2">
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
