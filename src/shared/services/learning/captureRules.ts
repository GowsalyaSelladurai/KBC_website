/**
 * Pure (no DB, no Prisma) rules for recorded-course capture moderation.
 * Kept separate so the state machine can be unit-tested without a database.
 */

export const MAX_ATTEMPTS_BEFORE_RESTRICTION = 2;
/** The capture signal must have been silent this long before a student can confirm they stopped. */
export const ACK_QUIET_MS = 5000;

export type CourseCaptureStatus = "OK" | "WARNING" | "RESTRICTED";

export type CaptureRuleRow = {
  status: string;
  attemptCount: number;
  warningAckAt: Date | null;
  lastSignalAt: Date | null;
};

export type BlockKind = "RESTRICTED" | "WARNING";

/** Which block (if any) the server must enforce for this row. */
export function getBlockKind(
  row: Pick<CaptureRuleRow, "status" | "warningAckAt"> | null,
): BlockKind | null {
  if (!row) return null;
  if (row.status === "RESTRICTED") return "RESTRICTED";
  if (row.status === "WARNING" && !row.warningAckAt) return "WARNING";
  return null;
}

export type ReportDecision =
  | { kind: "already-restricted" }
  | { kind: "continuation" } // same continuous capture session: do not count again
  | {
      kind: "new-attempt";
      nextAttemptCount: number;
      nextStatus: "WARNING" | "RESTRICTED";
    };

export function decideReport(row: CaptureRuleRow): ReportDecision {
  if (row.status === "RESTRICTED") return { kind: "already-restricted" };

  // Warning not yet acknowledged = the same capture session is still in progress.
  if (row.status === "WARNING" && !row.warningAckAt) {
    return { kind: "continuation" };
  }

  const nextAttemptCount = row.attemptCount + 1;
  return {
    kind: "new-attempt",
    nextAttemptCount,
    nextStatus:
      nextAttemptCount >= MAX_ATTEMPTS_BEFORE_RESTRICTION
        ? "RESTRICTED"
        : "WARNING",
  };
}

export type AckDecision =
  | { ok: true; alreadyClear: boolean }
  | { ok: false; reason: "RESTRICTED" }
  | { ok: false; reason: "TOO_SOON"; retryAfterMs: number };

export function decideAck(row: CaptureRuleRow | null, now: Date): AckDecision {
  if (!row || row.status === "OK" || row.warningAckAt) {
    return { ok: true, alreadyClear: true };
  }
  if (row.status === "RESTRICTED") return { ok: false, reason: "RESTRICTED" };

  const sinceSignal = row.lastSignalAt
    ? now.getTime() - row.lastSignalAt.getTime()
    : Number.POSITIVE_INFINITY;
  if (sinceSignal < ACK_QUIET_MS) {
    return {
      ok: false,
      reason: "TOO_SOON",
      retryAfterMs: ACK_QUIET_MS - sinceSignal,
    };
  }
  return { ok: true, alreadyClear: false };
}

export const WARNING_MESSAGE =
  "Stop screen recording to continue watching your lesson.";
export const RESTRICTED_MESSAGE =
  "Repeated screen-recording attempts detected. Please contact the administrator.";

export function buildModerationMessage(kind: BlockKind | null): string | null {
  if (kind === "RESTRICTED") return RESTRICTED_MESSAGE;
  if (kind === "WARNING") return WARNING_MESSAGE;
  return null;
}