"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ShootStatus } from "@prisma/client";
import { Trash2 } from "lucide-react";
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
  const [status, setStatus] = useState<ShootStatus>(currentStatus);
  const [isPending, startTransition] = useTransition();

  function handleSelect(nextStatus: ShootStatus) {
    if (nextStatus === status) return;
    const prev = status;
    setStatus(nextStatus);
    startTransition(async () => {
      const res = await updateShootStatusAction(shootId, nextStatus);
      if (!res.ok) setStatus(prev);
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
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-1.5">
        {PIPELINE_STEPS.map((step, idx) => {
          const active = status === step;
          const activeIdx = PIPELINE_STEPS.indexOf(status);
          const passed = activeIdx > idx;
          return (
            <button
              key={step}
              type="button"
              disabled={isPending}
              onClick={() => handleSelect(step)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : passed
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    : "bg-background text-zinc-600 hover:bg-zinc-100"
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
            "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
            status === "CANCELLED"
              ? "border-rose-600 bg-rose-600 text-white"
              : "text-rose-700 hover:bg-rose-50"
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
  );
}
