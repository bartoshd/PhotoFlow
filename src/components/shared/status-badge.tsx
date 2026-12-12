import type { LeadStatus, ShootStatus } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { uk } from "@/lib/i18n/uk";
import { cn } from "@/lib/utils";

const LEAD_BADGE_STYLES: Record<LeadStatus, string> = {
  NEW: "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/60",
  PRICE_SENT:
    "bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/60",
  SCHEDULING:
    "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60",
  AWAITING_DEPOSIT:
    "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/60",
  BOOKED:
    "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60",
  COMPLETED:
    "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  LOST: "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60",
};

const SHOOT_BADGE_STYLES: Record<ShootStatus, string> = {
  PLANNED:
    "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/60",
  SHOT: "bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/60",
  SELECTING:
    "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60",
  EDITING:
    "bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/60",
  DELIVERED:
    "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60",
  CANCELLED:
    "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60",
};

export function LeadStatusBadge({ status }: { status: LeadStatus }) {
  return (
    <Badge
      variant="outline"
      className={cn("font-medium", LEAD_BADGE_STYLES[status])}
    >
      {uk.leads.statuses[status]}
    </Badge>
  );
}

export function ShootStatusBadge({ status }: { status: ShootStatus }) {
  return (
    <Badge
      variant="outline"
      className={cn("font-medium", SHOOT_BADGE_STYLES[status])}
    >
      {uk.shoots.statuses[status]}
    </Badge>
  );
}
