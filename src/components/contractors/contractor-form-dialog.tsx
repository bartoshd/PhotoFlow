"use client";

import { useState, useTransition } from "react";
import { RefreshCw, Trash2 } from "lucide-react";
import {
  createContractorAction,
  deleteContractorAction,
  refreshContractorAvatarAction,
  updateContractorAction,
} from "@/app/actions/contractors";
import { ClientAvatar } from "@/components/shared/crm-helpers";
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
import { Textarea } from "@/components/ui/textarea";
import { uk } from "@/lib/i18n/uk";

export interface ContractorItem {
  id: string;
  name: string;
  role: string;
  phone: string | null;
  telegram: string | null;
  instagram: string | null;
  facebook: string | null;
  avatarUrl: string | null;
  notes: string | null;
  shootsCount: number;
}

export function ContractorFormDialog({
  contractor,
  trigger,
}: {
  contractor?: ContractorItem;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [roleValue, setRoleValue] = useState(contractor?.role ?? "");
  const [avatarUrl, setAvatarUrl] = useState(contractor?.avatarUrl ?? "");
  const [error, setError] = useState<string | null>(null);
  const [avatarNotice, setAvatarNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const isEdit = Boolean(contractor?.id);

  function handleRefreshAvatar() {
    if (!contractor?.id) return;
    setAvatarNotice(null);
    startTransition(async () => {
      const res = await refreshContractorAvatarAction(contractor.id);
      if (!res.ok) {
        setAvatarNotice(res.error);
        return;
      }
      if (res.data?.avatarUrl) {
        setAvatarUrl(res.data.avatarUrl);
        setAvatarNotice("Фото підтягнуто.");
      }
    });
  }

  function handleSubmit(formData: FormData) {
    setError(null);
    formData.set("role", roleValue);

    startTransition(async () => {
      const res =
        isEdit && contractor?.id
          ? await updateContractorAction(contractor.id, formData)
          : await createContractorAction(formData);

      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
    });
  }

  function handleDelete() {
    if (!contractor?.id) return;
    if (!window.confirm(uk.common.confirmDelete)) return;
    setError(null);
    startTransition(async () => {
      const res = await deleteContractorAction(contractor.id);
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
          setRoleValue(contractor?.role ?? "");
          setAvatarUrl(contractor?.avatarUrl ?? "");
          setAvatarNotice(null);
          setError(null);
        }
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEdit
              ? uk.contractors.editContractor
              : uk.contractors.addContractor}
          </DialogTitle>
        </DialogHeader>

        <form action={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="contractor-name">
              {uk.contractors.fields.name} *
            </Label>
            <Input
              id="contractor-name"
              name="name"
              required
              defaultValue={contractor?.name ?? ""}
              placeholder="Ірина Мельник"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="contractor-role">
              {uk.contractors.fields.role} *
            </Label>
            <Input
              id="contractor-role"
              name="role"
              required
              value={roleValue}
              onChange={(e) => setRoleValue(e.target.value)}
              placeholder="Візажист / Асистент / Стиліст"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {uk.contractors.roleSuggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setRoleValue(suggestion)}
                  className="rounded-full border bg-muted/50 px-2.5 py-0.5 text-xs text-foreground hover:bg-muted"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="contractor-phone">
                {uk.contractors.fields.phone}
              </Label>
              <Input
                id="contractor-phone"
                name="phone"
                defaultValue={contractor?.phone ?? ""}
                placeholder="+380..."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contractor-telegram">
                {uk.contractors.fields.telegram}
              </Label>
              <Input
                id="contractor-telegram"
                name="telegram"
                defaultValue={contractor?.telegram ?? ""}
                placeholder="@username"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contractor-instagram">
                {uk.contractors.fields.instagram}
              </Label>
              <Input
                id="contractor-instagram"
                name="instagram"
                defaultValue={contractor?.instagram ?? ""}
                placeholder="@insta"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="contractor-facebook">Facebook</Label>
              <Input
                id="contractor-facebook"
                name="facebook"
                defaultValue={contractor?.facebook ?? ""}
                placeholder="https://facebook.com/... або username"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contractor-avatar">
                URL аватарки (або авто з IG/FB)
              </Label>
              <div className="flex items-center gap-2">
                {contractor ? (
                  <ClientAvatar
                    name={contractor.name}
                    avatarUrl={avatarUrl || contractor.avatarUrl}
                    size="sm"
                  />
                ) : null}
                <Input
                  id="contractor-avatar"
                  name="avatarUrl"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://..."
                  className="text-xs"
                />
                {isEdit && (contractor?.instagram || contractor?.facebook) ? (
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    disabled={isPending}
                    onClick={handleRefreshAvatar}
                    title="Підтягнути фото профілю з Instagram / Facebook"
                    className="shrink-0"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isPending ? "animate-spin" : ""}`} />
                  </Button>
                ) : null}
              </div>
              {avatarNotice ? (
                <p className="text-[11px] text-muted-foreground">{avatarNotice}</p>
              ) : null}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="contractor-notes">
              {uk.contractors.fields.notes}
            </Label>
            <Textarea
              id="contractor-notes"
              name="notes"
              rows={3}
              defaultValue={contractor?.notes ?? ""}
              placeholder="Ставка, умови співпраці, місто..."
            />
          </div>

          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}

          <DialogFooter className="flex-row justify-between gap-2 sm:justify-between">
            {isEdit ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={handleDelete}
                disabled={isPending}
              >
                <Trash2 className="h-4 w-4" />
                <span>{uk.common.delete}</span>
              </Button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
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
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
