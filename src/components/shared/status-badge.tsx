import type { LeadStatus, ShootStatus } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { uk } from "@/lib/i18n/uk";
import { cn } from "@/lib/utils";

const LEAD_BADGE_STYLES: Record<LeadStatus, string> = {
  NEW: "bg-sky-100 text-sky-800 border-sky-200",
  PRICE_SENT: "bg-indigo-100 text-indigo-800 border-indigo-200",
  SCHEDULING: "bg-amber-100 text-amber-800 border-amber-200",
  AWAITING_DEPOSIT: "bg-orange-100 text-orange-800 border-orange-200",
  BOOKED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  COMPLETED: "bg-zinc-100 text-zinc-700 border-zinc-200",
  LOST: "bg-rose-100 text-rose-800 border-rose-200",
};

const SHOOT_BADGE_STYLES: Record<ShootStatus, string> = {
  PLANNED: "bg-sky-100 text-sky-800 border-sky-200",
  SHOT: "bg-violet-100 text-violet-800 border-violet-200",
  SELECTING: "bg-amber-100 text-amber-800 border-amber-200",
  EDITING: "bg-indigo-100 text-indigo-800 border-indigo-200",
  DELIVERED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  CANCELLED: "bg-rose-100 text-rose-800 border-rose-200",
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
