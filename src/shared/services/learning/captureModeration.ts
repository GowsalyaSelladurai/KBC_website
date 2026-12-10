import { prisma } from "@/shared/services/prisma";
import {
  ACK_QUIET_MS,
  buildModerationMessage,
  decideAck,
  decideReport,
  getBlockKind,
  type BlockKind,
  type CourseCaptureStatus,
} from "@/shared/services/learning/captureRules";

export { ACK_QUIET_MS };
export type { CourseCaptureStatus };

export const VALID_CAPTURE_REASONS = [
  "print-screen",
  "snipping-tool",
  "mac-screenshot",
  "screen-record",
  "print",
] as const;

/**
 * Course-level moderation state for one student+course.
 *
 * - `CourseCaptureRestriction` is the authoritative per-course state.
 * - `CourseVideoCaptureAttempt` stays as the per-lesson incident history and
 *   feeds the existing admin alert panel.
 */
export type CourseCaptureModerationState = {
  attemptCount: number;
  status: CourseCaptureStatus;
  blockKind: BlockKind | null;
  isPaused: boolean; // true whenever playback must be blocked (kept for client compat)
  awaitingAcknowledgement: boolean;
  lastReason: string | null;
  lastAttemptAt: string | null;
  restrictedAt: string | null;
  message: string | null;
};

type RestrictionRow = {
  status: string;
  attemptCount: number;
  warningAckAt: Date | null;
  lastSignalAt: Date | null;
  lastReason: string | null;
  lastAttemptAt: Date | null;
  restrictedAt: Date | null;
};

export function normalizeCaptureReason(raw: unknown): string {
  const value = typeof raw === "string" ? raw.trim() : "";
  return (VALID_CAPTURE_REASONS as readonly string[]).includes(value)
    ? value
    : "unknown";
}

export async function verifyLessonBelongsToCourse(
  courseId: number,
  lessonId: number,
): Promise<boolean> {
  const lesson = await prisma.lesson.findFirst({
    where: {
      id: lessonId,
      OR: [{ courseId }, { module: { courseId } }],
    },
    select: { id: true },
  });
  return Boolean(lesson);
}

export async function isLessonVideoReady(lessonId: number): Promise<boolean> {
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    select: { videoStatus: true },
  });
  return lesson?.videoStatus === "READY";
}

function stateFromRow(row: RestrictionRow | null): CourseCaptureModerationState {
  if (!row) {
    return {
      attemptCount: 0,
      status: "OK",
      blockKind: null,
      isPaused: false,
      awaitingAcknowledgement: false,
      lastReason: null,
      lastAttemptAt: null,
      restrictedAt: null,
      message: null,
    };
  }
  const blockKind = getBlockKind(row);
  return {
    attemptCount: row.attemptCount,
    status: (row.status as CourseCaptureStatus) || "OK",
    blockKind,
    isPaused: blockKind !== null,
    awaitingAcknowledgement: blockKind === "WARNING",
    lastReason: row.lastReason,
    lastAttemptAt: row.lastAttemptAt ? row.lastAttemptAt.toISOString() : null,
    restrictedAt: row.restrictedAt ? row.restrictedAt.toISOString() : null,
    message: buildModerationMessage(blockKind),
  };
}

/**
 * Legacy rows (written before course-level state existed) that are still
 * paused/restricted must keep blocking until an admin resumes them.
 */
async function getLegacyRestriction(
  userId: number,
  courseId: number,
): Promise<RestrictionRow | null> {
  const legacy = await prisma.courseVideoCaptureAttempt.findFirst({
    where: {
      userId,
      courseId,
      OR: [{ isPaused: true }, { status: { in: ["PAUSED", "RESTRICTED"] } }],
    },
    orderBy: { lastAttemptAt: "desc" },
  });
  if (!legacy) return null;
  return {
    status: "RESTRICTED",
    attemptCount: legacy.attemptCount,
    warningAckAt: null,
    lastSignalAt: legacy.lastAttemptAt,
    lastReason: legacy.lastReason,
    lastAttemptAt: legacy.lastAttemptAt,
    restrictedAt: legacy.pausedAt ?? legacy.lastAttemptAt,
  };
}

async function loadRow(
  userId: number,
  courseId: number,
): Promise<RestrictionRow | null> {
  const row = await prisma.courseCaptureRestriction.findUnique({
    where: { userId_courseId: { userId, courseId } },
  });
  if (row) return row;
  return getLegacyRestriction(userId, courseId);
}

export async function getStudentCaptureModerationState(params: {
  userId: number;
  courseId: number;
}): Promise<CourseCaptureModerationState> {
  return stateFromRow(await loadRow(params.userId, params.courseId));
}

export type CaptureBlockedPayload = {
  error: string;
  reason: "CAPTURE_RESTRICTED" | "CAPTURE_WARNING";
  moderationStatus: CourseCaptureStatus;
  blockKind: BlockKind;
  isPaused: true;
  attemptCount: number;
};

/**
 * Server-side gate shared by playback, heartbeat and completion.
 * Course-wide: it does not depend on which lesson is requested.
 * Returns a 403 payload when blocked, else null.
 */
export async function getCaptureBlockedPayload(params: {
  userId: number;
  courseId: number;
}): Promise<CaptureBlockedPayload | null> {
  const state = await getStudentCaptureModerationState(params);
  if (!state.blockKind) return null;
  return {
    error: state.message || "Playback is blocked for this course.",
    reason:
      state.blockKind === "RESTRICTED"
        ? "CAPTURE_RESTRICTED"
        : "CAPTURE_WARNING",
    moderationStatus: state.status,
    blockKind: state.blockKind,
    isPaused: true,
    attemptCount: state.attemptCount,
  };
}

async function getOrCreateRow(userId: number, courseId: number) {
  const existing = await prisma.courseCaptureRestriction.findUnique({
    where: { userId_courseId: { userId, courseId } },
  });
  if (existing) return existing;
  try {
    return await prisma.courseCaptureRestriction.create({
      data: { userId, courseId },
    });
  } catch (err) {
    if ((err as { code?: string } | null)?.code === "P2002") {
      return prisma.courseCaptureRestriction.findUniqueOrThrow({
        where: { userId_courseId: { userId, courseId } },
      });
    }
    throw err;
  }
}

/**
 * Records a detection signal from the client hook.
 * - First attempt in a period  -> WARNING (blocked until acknowledged)
 * - Further signals while the warning is unacknowledged are the SAME capture
 *   session: they refresh `lastSignalAt` but are not counted again.
 * - A new signal after the student acknowledged counts as the next attempt;
 *   the 2nd attempt restricts the whole course.
 */
export async function reportStudentCaptureAttempt(params: {
  userId: number;
  courseId: number;
  lessonId: number;
  reason: unknown;
}): Promise<CourseCaptureModerationState> {
  const { userId, courseId, lessonId } = params;
  const reason = normalizeCaptureReason(params.reason);
  const now = new Date();

  const hadRow = await prisma.courseCaptureRestriction.findUnique({
    where: { userId_courseId: { userId, courseId } },
    select: { id: true },
  });
  if (!hadRow) {
    const legacy = await getLegacyRestriction(userId, courseId);
    if (legacy) return stateFromRow(legacy);
  }

  const row = await getOrCreateRow(userId, courseId);
  const decision = decideReport(row);

  if (decision.kind === "already-restricted") {
    return stateFromRow(row);
  }

  if (decision.kind === "continuation") {
    await prisma.courseCaptureRestriction.updateMany({
      where: { id: row.id, status: "WARNING", warningAckAt: null },
      data: { lastSignalAt: now, lastReason: reason, lastLessonId: lessonId },
    });
    return getStudentCaptureModerationState({ userId, courseId });
  }

  const restricted = decision.nextStatus === "RESTRICTED";

  const applied = await prisma.$transaction(async (tx) => {
    // Optimistic guard: only apply if no concurrent report changed the row.
    const result = await tx.courseCaptureRestriction.updateMany({
      where: {
        id: row.id,
        attemptCount: row.attemptCount,
        status: row.status,
        warningAckAt: row.warningAckAt,
      },
      data: {
        attemptCount: decision.nextAttemptCount,
        lifetimeCount: { increment: 1 },
        status: decision.nextStatus,
        lastLessonId: lessonId,
        lastReason: reason,
        lastSignalAt: now,
        lastAttemptAt: now,
        warningAckAt: null,
        restrictedAt: restricted ? now : row.restrictedAt,
        resolvedAt: null,
      },
    });
    if (result.count === 0) return false;

    // Per-lesson incident history that feeds the existing admin alert panel.
    await tx.courseVideoCaptureAttempt.upsert({
      where: { userId_lessonId: { userId, lessonId } },
      create: {
        userId,
        courseId,
        lessonId,
        attemptCount: 1,
        status: decision.nextStatus,
        isPaused: restricted,
        lastReason: reason,
        lastAttemptAt: now,
        pausedAt: restricted ? now : null,
      },
      update: {
        attemptCount: { increment: 1 },
        status: decision.nextStatus,
        isPaused: restricted,
        lastReason: reason,
        lastAttemptAt: now,
        ...(restricted ? { pausedAt: now } : {}),
        resolvedAt: null,
      },
    });
    return true;
  });

  // If a concurrent report won the race, this returns its persisted state.
  void applied;
  return getStudentCaptureModerationState({ userId, courseId });
}

export type AcknowledgeResult =
  | { ok: true; state: CourseCaptureModerationState }
  | {
      ok: false;
      reason: "RESTRICTED" | "TOO_SOON";
      retryAfterMs?: number;
      state: CourseCaptureModerationState;
    };

/**
 * Student confirms they stopped recording. Only accepted once the capture
 * signal has been quiet for ACK_QUIET_MS. Never lifts a RESTRICTED course.
 */
export async function acknowledgeCaptureWarning(params: {
  userId: number;
  courseId: number;
}): Promise<AcknowledgeResult> {
  const { userId, courseId } = params;
  const row = await prisma.courseCaptureRestriction.findUnique({
    where: { userId_courseId: { userId, courseId } },
  });
  const now = new Date();

  if (!row) {
    const legacy = await getLegacyRestriction(userId, courseId);
    const state = stateFromRow(legacy);
    return legacy
      ? { ok: false, reason: "RESTRICTED", state }
      : { ok: true, state };
  }

  const decision = decideAck(row, now);
  if (decision.ok === false) {
    const state = stateFromRow(row);
    return decision.reason === "TOO_SOON"
      ? {
          ok: false,
          reason: "TOO_SOON",
          retryAfterMs: decision.retryAfterMs,
          state,
        }
      : { ok: false, reason: "RESTRICTED", state };
  }

  if (!decision.alreadyClear) {
    await prisma.courseCaptureRestriction.updateMany({
      where: { id: row.id, status: "WARNING", warningAckAt: null },
      data: { warningAckAt: now },
    });
  }
  return { ok: true, state: await getStudentCaptureModerationState(params) };
}

export async function listAdminCourseCaptureAlerts() {
  const [rows, activeRestrictions] = await Promise.all([
    prisma.courseVideoCaptureAttempt.findMany({
      orderBy: [{ lastAttemptAt: "desc" }],
      take: 100,
      select: {
        id: true,
        userId: true,
        courseId: true,
        lessonId: true,
        attemptCount: true,
        status: true,
        isPaused: true,
        lastReason: true,
        lastAttemptAt: true,
        pausedAt: true,
        resolvedAt: true,
        user: { select: { name: true, email: true } },
        course: { select: { title: true } },
        lesson: { select: { title: true } },
      },
    }),
    prisma.courseCaptureRestriction.findMany({
      where: { status: { not: "OK" } },
      orderBy: [{ updatedAt: "desc" }],
      take: 100,
      select: {
        id: true,
        userId: true,
        courseId: true,
        status: true,
        attemptCount: true,
        lastLessonId: true,
        lastReason: true,
        lastSignalAt: true,
        lastAttemptAt: true,
        warningAckAt: true,
        restrictedAt: true,
        resolvedAt: true,
        updatedAt: true,
        user: { select: { name: true, email: true } },
        course: { select: { title: true } },
      },
    }),
  ]);

  const pairs = Array.from(
    new Map(
      rows.map((r) => [`${r.userId}:${r.courseId}`, [r.userId, r.courseId]]),
    ).values(),
  );
  const states = pairs.length
    ? await prisma.courseCaptureRestriction.findMany({
        where: {
          OR: pairs.map(([userId, courseId]) => ({ userId, courseId })),
        },
      })
    : [];
  const stateByKey = new Map<string, RestrictionRow & { userId: number; courseId: number }>(
    states.map((s: RestrictionRow & { userId: number; courseId: number }) => [
      `${s.userId}:${s.courseId}`,
      s,
    ]),
  );

  const representedPairs = new Set<string>();
  const alerts = rows.map((row) => {
    const key = `${row.userId}:${row.courseId}`;
    representedPairs.add(key);
    const course = stateByKey.get(key) ?? null;
    let status: string;
    let isPaused: boolean;
    let attemptCount: number;
    if (course) {
      const kind = getBlockKind(course);
      isPaused = kind === "RESTRICTED";
      attemptCount = course.attemptCount;
      status =
        kind === "RESTRICTED"
          ? "RESTRICTED"
          : kind === "WARNING" || course.status === "WARNING"
            ? "WARNING"
            : "RESUMED";
    } else {
      // Legacy rows without course-level state.
      isPaused =
        row.isPaused || row.status === "PAUSED" || row.status === "RESTRICTED";
      attemptCount = row.attemptCount;
      status = isPaused ? "RESTRICTED" : row.status;
    }
    return {
      id: row.id,
      userId: row.userId,
      studentName: row.user.name,
      studentEmail: row.user.email,
      courseId: row.courseId,
      courseTitle: row.course.title,
      lessonId: row.lessonId,
      lessonTitle: row.lesson.title,
      attemptCount, // current moderation period, course-wide
      lessonIncidentCount: row.attemptCount, // historical, this lesson
      status,
      isPaused,
      lastReason: row.lastReason,
      lastAttemptAt: row.lastAttemptAt.toISOString(),
      pausedAt: row.pausedAt ? row.pausedAt.toISOString() : null,
      resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
      restrictedAt: course?.restrictedAt
        ? course.restrictedAt.toISOString()
        : null,
    };
  });

  // Include any non-OK CourseCaptureRestriction that has no CourseVideoCaptureAttempt row yet.
  const missingRestrictions = activeRestrictions.filter(
    (r) => !representedPairs.has(`${r.userId}:${r.courseId}`),
  );
  if (missingRestrictions.length > 0) {
    const lessonIds = Array.from(
      new Set(
        missingRestrictions
          .map((r) => r.lastLessonId)
          .filter((id): id is number => typeof id === "number" && id > 0),
      ),
    );
    const lessons = lessonIds.length
      ? await prisma.lesson.findMany({
          where: { id: { in: lessonIds } },
          select: { id: true, title: true },
        })
      : [];
    const lessonTitleById = new Map(lessons.map((l) => [l.id, l.title]));

    for (const r of missingRestrictions) {
      const kind = getBlockKind(r);
      const isPaused = kind === "RESTRICTED";
      const status =
        kind === "RESTRICTED"
          ? "RESTRICTED"
          : kind === "WARNING" || r.status === "WARNING"
            ? "WARNING"
            : "RESUMED";
      const timestamp = (
        r.lastAttemptAt ??
        r.restrictedAt ??
        r.updatedAt
      ).toISOString();

      alerts.push({
        id: -r.id,
        userId: r.userId,
        studentName: r.user.name,
        studentEmail: r.user.email,
        courseId: r.courseId,
        courseTitle: r.course.title,
        lessonId: r.lastLessonId ?? 0,
        lessonTitle: r.lastLessonId
          ? lessonTitleById.get(r.lastLessonId) ?? `Lesson #${r.lastLessonId}`
          : "Recorded Course",
        attemptCount: r.attemptCount,
        lessonIncidentCount: r.attemptCount,
        status,
        isPaused,
        lastReason: r.lastReason ?? "unknown",
        lastAttemptAt: timestamp,
        pausedAt: r.restrictedAt ? r.restrictedAt.toISOString() : null,
        resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null,
        restrictedAt: r.restrictedAt ? r.restrictedAt.toISOString() : null,
      });
    }
  }

  // Restricted courses first, then newest incident.
  return alerts.sort(
    (a, b) =>
      Number(b.isPaused) - Number(a.isPaused) ||
      b.lastAttemptAt.localeCompare(a.lastAttemptAt),
  );
}

/**
 * Admin Resume / Restrict. `id` is a CourseVideoCaptureAttempt (alert) id; the
 * action applies to that student's WHOLE course. Incident rows are preserved.
 */
export async function applyAdminCourseCaptureAction(params: {
  id: number;
  action: "resume" | "restrict";
  adminUserId: number;
}) {
  let target: { id: number; userId: number; courseId: number } | null = null;
  let fromRestrictionOnly = false;

  if (params.id > 0) {
    target = await prisma.courseVideoCaptureAttempt.findUnique({
      where: { id: params.id },
      select: { id: true, userId: true, courseId: true },
    });
  } else if (params.id < 0) {
    target = await prisma.courseCaptureRestriction.findUnique({
      where: { id: Math.abs(params.id) },
      select: { id: true, userId: true, courseId: true },
    });
    fromRestrictionOnly = true;
  }

  if (!target) return null;

  const { userId, courseId } = target;
  const now = new Date();
  const adminId = params.adminUserId;

  await prisma.$transaction(async (tx) => {
    if (params.action === "resume") {
      // New moderation period: counter reset, restriction cleared.
      await tx.courseCaptureRestriction.upsert({
        where: { userId_courseId: { userId, courseId } },
        create: {
          userId,
          courseId,
          status: "OK",
          attemptCount: 0,
          resolvedAt: now,
          resolvedById: adminId,
        },
        update: {
          status: "OK",
          attemptCount: 0,
          warningAckAt: null,
          restrictedAt: null,
          resolvedAt: now,
          resolvedById: adminId,
        },
      });
      await tx.courseVideoCaptureAttempt.updateMany({
        where: { userId, courseId },
        data: {
          status: "RESUMED",
          isPaused: false,
          resolvedAt: now,
          resolvedById: adminId,
        },
      });
      return;
    }

    await tx.courseCaptureRestriction.upsert({
      where: { userId_courseId: { userId, courseId } },
      create: {
        userId,
        courseId,
        status: "RESTRICTED",
        attemptCount: 2,
        restrictedAt: now,
        resolvedAt: now,
        resolvedById: adminId,
      },
      update: {
        status: "RESTRICTED",
        restrictedAt: now,
        resolvedAt: now,
        resolvedById: adminId,
      },
    });
    await tx.courseVideoCaptureAttempt.updateMany({
      where: { userId, courseId },
      data: {
        status: "RESTRICTED",
        isPaused: true,
        resolvedAt: now,
        resolvedById: adminId,
      },
    });
    await tx.courseVideoCaptureAttempt.updateMany({
      where: { userId, courseId, pausedAt: null },
      data: { pausedAt: now },
    });
  });

  if (fromRestrictionOnly) {
    const updatedRestriction =
      await prisma.courseCaptureRestriction.findUniqueOrThrow({
        where: { id: target.id },
      });
    return {
      id: -updatedRestriction.id,
      status: updatedRestriction.status === "OK" ? "RESUMED" : updatedRestriction.status,
      isPaused: updatedRestriction.status === "RESTRICTED",
      resolvedAt: updatedRestriction.resolvedAt,
    };
  }

  const updated = await prisma.courseVideoCaptureAttempt.findUniqueOrThrow({
    where: { id: target.id },
  });
  return updated;
}