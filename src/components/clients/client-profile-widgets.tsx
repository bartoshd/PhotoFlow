"use client";

import { useState, useTransition } from "react";
import { ShieldCheck } from "lucide-react";
import {
  quickSetClientFollowUpAction,
  toggleClientPortfolioConsentAction,
} from "@/app/actions/clients";
import { QuickFollowUpBar } from "@/components/shared/crm-helpers";
import { cn, formatDateUk } from "@/lib/utils";

export function ClientFollowUpWidget({
  clientId,
  initialDate,
  initialNote,
}: {
  clientId: string;
  initialDate: string | null;
  initialNote: string | null;
}) {
  return (
    <QuickFollowUpBar
      title="Запланувати наступний дотик (Follow-up)"
      initialDate={initialDate}
      initialNote={initialNote}
      onSave={(dateYmd, note) =>
        quickSetClientFollowUpAction({
          clientId,
          followUpAt: dateYmd,
          followUpNote: note,
        })
      }
    />
  );
}

export function ClientPortfolioConsentToggle({
  clientId,
  initialConsent,
  initialConsentAt,
}: {
  clientId: string;
  initialConsent: boolean;
  initialConsentAt: string | null;
}) {
  const [consent, setConsent] = useState(initialConsent);
  const [consentAt, setConsentAt] = useState(initialConsentAt);
  const [isPending, startTransition] = useTransition();

  function handleToggle() {
    const next = !consent;
    setConsent(next);
    startTransition(async () => {
      const res = await toggleClientPortfolioConsentAction(clientId, next);
      if (!res.ok) {
        setConsent(!next);
        return;
      }
      if (res.data) {
        setConsentAt(res.data.portfolioConsentAt);
      }
    });
  }

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={handleToggle}
      title="DSGVO / KUG §22: добровільна згода на публікацію кадрів у портфоліо"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1 text-xs font-medium transition-colors",
        consent
          ? "border-emerald-700/30 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200"
          : "border-border bg-card text-muted-foreground hover:text-foreground"
      )}
    >
      <ShieldCheck className="h-3.5 w-3.5" />
      <span>
        {consent ? "DSGVO: згода є" : "DSGVO: згоди немає"}
        {consentAt ? ` (${formatDateUk(consentAt)})` : ""}
      </span>
    </button>
  );
}
