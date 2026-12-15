import type { LeadStatus, ShootStatus } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { uk } from "@/lib/i18n/uk";
import { cn } from "@/lib/utils";

const LEAD_BADGE_STYLES: Record<
  LeadStatus,
  { pill: string; dot: string }
> = {
  NEW: {
    pill: "border-border bg-card text-foreground",
    dot: "bg-[#A84300] dark:bg-[#FF7A1F]",
  },
  PRICE_SENT: {
    pill: "border-border bg-muted/60 text-foreground",
    dot: "bg-stone-500 dark:bg-stone-400",
  },
  SCHEDULING: {
    pill: "border-amber-700/25 bg-amber-50/60 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200",
    dot: "bg-amber-600 dark:bg-amber-400",
  },
  AWAITING_DEPOSIT: {
    pill: "border-[#A84300]/30 bg-secondary/70 text-foreground",
    dot: "bg-[#FF6600]",
  },
  BOOKED: {
    pill: "border-emerald-700/25 bg-emerald-50/60 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200",
    dot: "bg-emerald-600 dark:bg-emerald-400",
  },
  COMPLETED: {
    pill: "border-border bg-muted text-muted-foreground",
    dot: "bg-stone-400 dark:bg-stone-500",
  },
  LOST: {
    pill: "border-rose-700/25 bg-rose-50/50 text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-200",
    dot: "bg-rose-600 dark:bg-rose-400",
  },
};

const SHOOT_BADGE_STYLES: Record<
  ShootStatus,
  { pill: string; dot: string }
> = {
  PLANNED: {
    pill: "border-border bg-card text-foreground",
    dot: "bg-stone-700 dark:bg-stone-300",
  },
  SHOT: {
    pill: "border-[#A84300]/30 bg-secondary/70 text-foreground",
    dot: "bg-[#FF6600]",
  },
  SELECTING: {
    pill: "border-amber-700/25 bg-amber-50/60 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200",
    dot: "bg-amber-600 dark:bg-amber-400",
  },
  EDITING: {
    pill: "border-border bg-muted/70 text-foreground",
    dot: "bg-[#A84300] dark:bg-[#FF7A1F]",
  },
  DELIVERED: {
    pill: "border-emerald-700/25 bg-emerald-50/60 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200",
    dot: "bg-emerald-600 dark:bg-emerald-400",
  },
  CANCELLED: {
    pill: "border-rose-700/25 bg-rose-50/50 text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-200",
    dot: "bg-rose-600 dark:bg-rose-400",
  },
};

export function LeadStatusBadge({ status }: { status: LeadStatus }) {
  const style = LEAD_BADGE_STYLES[status];
  return (
    <Badge
      variant="outline"
      className={cn("gap-1.5 font-medium", style.pill)}
    >
      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", style.dot)} />
      <span>{uk.leads.statuses[status]}</span>
    </Badge>
  );
}

export function ShootStatusBadge({ status }: { status: ShootStatus }) {
  const style = SHOOT_BADGE_STYLES[status];
  return (
    <Badge
      variant="outline"
      className={cn("gap-1.5 font-medium", style.pill)}
    >
      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", style.dot)} />
      <span>{uk.shoots.statuses[status]}</span>
    </Badge>
  );
}
