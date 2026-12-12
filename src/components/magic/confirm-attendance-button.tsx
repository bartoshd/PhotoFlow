"use client";

import { useState, useTransition } from "react";
import { CheckCircle2 } from "lucide-react";
import { confirmCrewAttendanceAction } from "@/app/actions/contractors";
import { Button } from "@/components/ui/button";
import { formatDateTimeUk } from "@/lib/utils";

export function ConfirmAttendanceButton({
  accessToken,
  initialConfirmed,
  initialConfirmedAt,
}: {
  accessToken: string;
  initialConfirmed: boolean;
  initialConfirmedAt: string | null;
}) {
  const [confirmed, setConfirmed] = useState(initialConfirmed);
  const [confirmedAt, setConfirmedAt] = useState<string | null>(
    initialConfirmedAt
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleConfirm() {
    setError(null);
    startTransition(async () => {
      const res = await confirmCrewAttendanceAction(accessToken);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setConfirmed(true);
      setConfirmedAt(res.data?.confirmedAt ?? new Date().toISOString());
    });
  }

  if (confirmed) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <div>
          <p>Ви підтвердили участь у зйомці</p>
          {confirmedAt ? (
            <p className="text-xs font-normal text-emerald-700 dark:text-emerald-300">
              Підтверджено: {formatDateTimeUk(confirmedAt)}
            </p>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        onClick={handleConfirm}
        disabled={isPending}
        className="h-11 w-full gap-2 bg-emerald-600 text-base text-white hover:bg-emerald-700"
      >
        <CheckCircle2 className="h-5 w-5" />
        <span>
          {isPending ? "Підтвердження..." : "Підтвердити участь (Confirm Attendance)"}
        </span>
      </Button>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
