"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, CircleDollarSign } from "lucide-react";
import { updateShootPaymentStatusAction } from "@/app/actions/shoots";
import { cn } from "@/lib/utils";

export function QuickPaidButton({
  shootId,
  isFullyPaid: initialPaid,
  isTfp = false,
  price,
}: {
  shootId: string;
  isFullyPaid: boolean;
  isTfp?: boolean;
  price: number;
}) {
  const router = useRouter();
  const [paid, setPaid] = useState(initialPaid);
  const [isPending, startTransition] = useTransition();

  if (isTfp || price <= 0) return null;

  function handleToggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const next = !paid;
    setPaid(next);
    startTransition(async () => {
      const res = await updateShootPaymentStatusAction(shootId, {
        isFullyPaid: next,
      });
      if (!res.ok) {
        setPaid(!next);
        return;
      }
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={handleToggle}
      title={
        paid
          ? "Позначено як повністю сплачено (натисніть, щоб скасувати)"
          : "Швидко позначити зйомку як сплачену (готівка / без рахунку)"
      }
      className={cn(
        "inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 text-[11px] font-medium transition-colors active:scale-[0.98]",
        paid
          ? "border-emerald-700/25 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100/70 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200"
          : "border-border bg-background text-foreground hover:border-[var(--brand-orange-text)] hover:text-[var(--brand-orange-text)]"
      )}
    >
      {paid ? (
        <>
          <Check className="h-3 w-3" />
          <span>Сплачено</span>
        </>
      ) : (
        <>
          <CircleDollarSign className="h-3 w-3" />
          <span>Сплачено</span>
        </>
      )}
    </button>
  );
}
