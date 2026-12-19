"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ShootStatus } from "@prisma/client";
import { Check, Trash2, X } from "lucide-react";
import {
  deleteShootAction,
  updateShootStatusAction,
} from "@/app/actions/shoots";
import { Button } from "@/components/ui/button";
import { uk } from "@/lib/i18n/uk";
import { cn } from "@/lib/utils";

const PIPELINE_STEPS: ShootStatus[] = [
  "PLANNED",
  "SHOT",
  "SELECTING",
  "EDITING",
  "DELIVERED",
];

export function ShootStatusStepper({
  shootId,
  currentStatus,
}: {
  shootId: string;
  currentStatus: ShootStatus;
}) {
  const router = useRouter();
  const [pendingStatus, setPendingStatus] = useState<ShootStatus>(currentStatus);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setPendingStatus(currentStatus);
  }, [currentStatus]);

  const hasUnsavedChange = pendingStatus !== currentStatus;

  function handleSelect(nextStatus: ShootStatus) {
    setError(null);
    setPendingStatus(nextStatus);
  }

  function handleSaveStatus() {
    if (!hasUnsavedChange) return;
    setError(null);
    startTransition(async () => {
      const res = await updateShootStatusAction(shootId, pendingStatus);
      if (!res.ok) {
        setError(res.error);
        setPendingStatus(currentStatus);
        return;
      }
      router.refresh();
    });
  }

  function handleDelete() {
    if (!window.confirm(uk.common.confirmDelete)) return;
    startTransition(async () => {
      const res = await deleteShootAction(shootId);
      if (res.ok) router.push("/shoots");
    });
  }

  return (
    <div className="space-y-2.5 rounded-[6px] border bg-card p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {PIPELINE_STEPS.map((step, idx) => {
            const isCurrent = currentStatus === step;
            const isSelected = pendingStatus === step;
            const activeIdx = PIPELINE_STEPS.indexOf(currentStatus);
            const passed = activeIdx > idx;
            return (
              <button
                key={step}
                type="button"
                disabled={isPending}
                onClick={() => handleSelect(step)}
                className={cn(
                  "rounded-[4px] border px-3 py-1.5 text-xs font-medium transition-colors",
                  isSelected && !isCurrent
                    ? "border-[var(--brand-orange-text)] bg-secondary text-foreground ring-1 ring-[var(--brand-orange-text)]"
                    : isCurrent
                      ? "border-primary bg-primary text-primary-foreground"
                      : passed
                        ? "border-emerald-700/25 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100/70 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200"
                        : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {uk.shoots.statuses[step]}
              </button>
            );
          })}
          <button
            type="button"
            disabled={isPending}
            onClick={() => handleSelect("CANCELLED")}
            className={cn(
              "rounded-[4px] border px-3 py-1.5 text-xs font-medium transition-colors",
              pendingStatus === "CANCELLED"
                ? "border-rose-600 bg-rose-600 text-white"
                : "border-border text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/30"
            )}
          >
            {uk.shoots.statuses.CANCELLED}
          </button>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isPending}
          onClick={handleDelete}
          className="self-end gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive sm:self-auto"
        >
          <Trash2 className="h-4 w-4" />
          <span>{uk.common.delete}</span>
        </Button>
      </div>

      {hasUnsavedChange ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-[var(--brand-orange-text)]/35 bg-secondary/60 px-3 py-2 text-xs">
          <span>
            Змінити статус з{" "}
            <strong>{uk.shoots.statuses[currentStatus]}</strong> на{" "}
            <strong>{uk.shoots.statuses[pendingStatus]}</strong>?
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={isPending}
              onClick={() => {
                setError(null);
                setPendingStatus(currentStatus);
              }}
              className="h-7 gap-1 px-2 text-xs"
            >
              <X className="h-3.5 w-3.5" />
              <span>Скасувати</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="accent"
              disabled={isPending}
              onClick={handleSaveStatus}
              className="h-7 gap-1 px-3 text-xs"
            >
              <Check className="h-3.5 w-3.5" />
              <span>{isPending ? "Збереження..." : "Зберегти статус"}</span>
            </Button>
          </div>
        </div>
      ) : null}

      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
