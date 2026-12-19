import { db } from "@/lib/db";

/**
 * Automatically advances PLANNED shoots whose end time (or startTime + 2h when endTime is unset)
 * has already passed into SHOT status so post-production tracking kicks in automatically.
 */
export async function autoAdvancePastPlannedShoots(
  studioId?: string
): Promise<number> {
  try {
    const now = new Date();
    const fallbackCutoff = new Date(now.getTime() - 2 * 3_600_000);

    const res = await db.shoot.updateMany({
      where: {
        ...(studioId ? { studioId } : {}),
        status: "PLANNED",
        startTime: { lt: now },
        OR: [
          { endTime: { not: null, lt: now } },
          { endTime: null, startTime: { lt: fallbackCutoff } },
        ],
      },
      data: {
        status: "SHOT",
      },
    });

    return res.count;
  } catch {
    return 0;
  }
}

export function computeUpdatedDeadline(params: {
  newStartTime: Date;
  oldStartTime?: Date | null;
  submittedDeadline?: Date | null;
  oldDeadline?: Date | null;
  submittedOffset?: number | null;
  oldOffset?: number | null;
  clearOffset?: boolean;
}): { deliveryDeadline: Date | null; deadlineDaysOffset: number | null } {
  const {
    newStartTime,
    oldStartTime,
    submittedDeadline,
    oldDeadline,
    submittedOffset,
    oldOffset,
    clearOffset,
  } = params;

  if (clearOffset) {
    return {
      deliveryDeadline: submittedDeadline ?? null,
      deadlineDaysOffset: null,
    };
  }

  // Explicit preset selected in this submission
  if (submittedOffset && submittedOffset > 0) {
    return {
      deliveryDeadline: new Date(
        newStartTime.getTime() + submittedOffset * 86_400_000
      ),
      deadlineDaysOffset: submittedOffset,
    };
  }

  // Existing shoot had a day-based offset and startTime was rescheduled
  const startChanged =
    Boolean(oldStartTime) && oldStartTime!.getTime() !== newStartTime.getTime();
  const deadlineUnchangedByUser =
    (!submittedDeadline && !oldDeadline) ||
    (Boolean(submittedDeadline) &&
      Boolean(oldDeadline) &&
      Math.abs(submittedDeadline!.getTime() - oldDeadline!.getTime()) < 60_000);

  if (oldOffset && oldOffset > 0 && startChanged && deadlineUnchangedByUser) {
    return {
      deliveryDeadline: new Date(
        newStartTime.getTime() + oldOffset * 86_400_000
      ),
      deadlineDaysOffset: oldOffset,
    };
  }

  return {
    deliveryDeadline: submittedDeadline ?? null,
    deadlineDaysOffset:
      deadlineUnchangedByUser ? (oldOffset ?? null) : null,
  };
}
