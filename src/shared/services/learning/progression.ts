import { Prisma, VideoStatus } from "@/generated/prisma/client";
import {
  getAuthorizedBunnyPlayback,
  syncLessonWithBunny,
  syncProcessingLessonsBatch,
  type BunnyPlaybackInfo,
} from "@/shared/services/bunny";
import { prisma } from "@/shared/services/prisma";

export type LockedReason =
  | "VIDEO_NOT_READY"
  | "PREVIOUS_LESSON_INCOMPLETE"
  | null;

export type LessonProgressionItem = {
  id: string;
  moduleId: string;
  moduleTitle: string;
  title: string;
  description: string | null;
  sortOrder: number;
  durationSeconds: number | null;
  isPreview: boolean;
  videoStatus: VideoStatus;
  isEligible: boolean;
  isUnlocked: boolean;
  isCompleted: boolean;
  completedAt: string | null;
  lockedReason: LockedReason;
};

export type ModuleProgressionItem = {
  id: string;
  title: string;
  sortOrder: number;
  lessons: LessonProgressionItem[];
};

export type ProgressionSummary = {
  totalModules: number;
  totalLessons: number;
  totalEligibleLessons: number;
  completedLessons: number;
  completionPercentage: number;
};

export type CourseProgressionResult = {
  courseId: string;
  courseTitle: string;
  studentKey: string;
  modules: ModuleProgressionItem[];
  currentUnlockableLesson: LessonProgressionItem | null;
  summary: ProgressionSummary;
};

export class LearningRuleError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type DbClient = Prisma.TransactionClient | typeof prisma;

type RawLesson = {
  id: number;
  title: string;
  description: string | null;
  sortOrder: number;
  durationSeconds: number | null;
  isPreview: boolean;
  videoStatus: VideoStatus;
  bunnyVideoId: string | null;
};

function isLessonEligibleForLearning(lesson: RawLesson): boolean {
  return (
    lesson.videoStatus === "READY" &&
    typeof lesson.bunnyVideoId === "string" &&
    lesson.bunnyVideoId.trim().length > 0
  );
}

async function loadOrderedPublishedCourse(courseId: number, db: DbClient) {
  return db.course.findFirst({
    where: {
      id: courseId,
      status: "PUBLISHED",
      active: true,
    },
    select: {
      id: true,
      title: true,
      modules: {
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          title: true,
          sortOrder: true,
          lessons: {
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
            select: {
              id: true,
              title: true,
              description: true,
              sortOrder: true,
              durationSeconds: true,
              isPreview: true,
              videoStatus: true,
              bunnyVideoId: true,
            },
          },
        },
      },
    },
  });
}

type CompletedLessonRecord = {
  lessonId: number;
  completed: boolean;
  completedAt: Date | null;
};

async function getCompletedLessonRecords(
  db: DbClient,
  userId: number,
  lessonIds: number[],
): Promise<CompletedLessonRecord[]> {
  if (lessonIds.length === 0) return [];
  return db.videoProgress.findMany({
    where: {
      userId,
      completed: true,
      lessonId: { in: lessonIds },
    },
    select: {
      lessonId: true,
      completed: true,
      completedAt: true,
    },
  });
}

async function getCompletedLessonRecordsForCourse(
  db: DbClient,
  userId: number,
  courseId: number,
): Promise<CompletedLessonRecord[]> {
  return db.videoProgress.findMany({
    where: {
      userId,
      completed: true,
      lesson: {
        module: {
          courseId,
        },
      },
    },
    select: {
      lessonId: true,
      completed: true,
      completedAt: true,
    },
  });
}

function buildProgression(params: {
  course: NonNullable<Awaited<ReturnType<typeof loadOrderedPublishedCourse>>>;
  userId: number;
  completedRecords: CompletedLessonRecord[];
}): {
  progression: CourseProgressionResult;
  orderedLessons: LessonProgressionItem[];
} {
  const { course, userId, completedRecords } = params;

  const completedMap = new Map<number, CompletedLessonRecord>();
  for (const row of completedRecords) {
    completedMap.set(row.lessonId, row);
  }

  const orderedLessons: LessonProgressionItem[] = [];
  let totalLessons = 0;
  let totalEligibleLessons = 0;
  let completedEligibleCount = 0;
  let previousLessonsAllCompleted = true;
  let currentUnlockableLesson: LessonProgressionItem | null = null;

  const modules: ModuleProgressionItem[] = course.modules.map((mod) => {
    const lessons: LessonProgressionItem[] = mod.lessons.map((lesson) => {
      totalLessons++;
      const isEligible = isLessonEligibleForLearning(lesson);
      const record = completedMap.get(lesson.id);
      const isCompleted = Boolean(record?.completed);
      const completedAtDate = isCompleted ? (record?.completedAt ?? null) : null;

      if (isEligible) {
        totalEligibleLessons++;
        if (isCompleted) {
          completedEligibleCount++;
        }
      }

      const isUnlocked =
        isEligible && (previousLessonsAllCompleted || isCompleted);

      const lockedReason: LockedReason = !isEligible
        ? "VIDEO_NOT_READY"
        : isUnlocked
          ? null
          : "PREVIOUS_LESSON_INCOMPLETE";

      const item: LessonProgressionItem = {
        id: String(lesson.id),
        moduleId: String(mod.id),
        moduleTitle: mod.title,
        title: lesson.title,
        description: lesson.description,
        sortOrder: lesson.sortOrder,
        durationSeconds: lesson.durationSeconds,
        isPreview: lesson.isPreview,
        videoStatus: lesson.videoStatus,
        isEligible,
        isUnlocked,
        isCompleted,
        completedAt: completedAtDate ? completedAtDate.toISOString() : null,
        lockedReason,
      };

      orderedLessons.push(item);

      if (!currentUnlockableLesson && isUnlocked && !isCompleted) {
        currentUnlockableLesson = item;
      }

      // Every preceding lesson in the curriculum must be completed before later lessons unlock.
      // An unavailable (non-READY) lesson cannot be completed, so it blocks all subsequent lessons.
      previousLessonsAllCompleted = previousLessonsAllCompleted && isCompleted;

      return item;
    });

    return {
      id: String(mod.id),
      title: mod.title,
      sortOrder: mod.sortOrder,
      lessons,
    };
  });

  const completionPercentage =
    totalEligibleLessons > 0
      ? Math.round((completedEligibleCount / totalEligibleLessons) * 100)
      : 0;

  return {
    progression: {
      courseId: String(course.id),
      courseTitle: course.title,
      studentKey: String(userId),
      modules,
      currentUnlockableLesson,
      summary: {
        totalModules: course.modules.length,
        totalLessons,
        totalEligibleLessons,
        completedLessons: completedEligibleCount,
        completionPercentage,
      },
    },
    orderedLessons,
  };
}

export async function getCourseProgression(params: {
  userId: number;
  courseId: number;
  db?: DbClient;
}): Promise<CourseProgressionResult> {
  const db = params.db ?? prisma;
  const [course, completedRecords] = await Promise.all([
    loadOrderedPublishedCourse(params.courseId, db),
    getCompletedLessonRecordsForCourse(db, params.userId, params.courseId),
  ]);

  if (!course) {
    throw new LearningRuleError(404, "Published course not found.");
  }

  // Fallback sync only for PROCESSING lessons when not inside an active transaction
  if (db === prisma) {
    const allLessons = course.modules.flatMap((mod) => mod.lessons);
    const syncResults = await syncProcessingLessonsBatch(allLessons);
    if (syncResults.size > 0) {
      for (const mod of course.modules) {
        for (const lesson of mod.lessons) {
          const synced = syncResults.get(lesson.id);
          if (synced) {
            lesson.videoStatus = synced.videoStatus;
            lesson.durationSeconds = synced.durationSeconds;
          }
        }
      }
    }
  }

  return buildProgression({
    course,
    userId: params.userId,
    completedRecords,
  }).progression;
}

export async function completeLessonForStudent(params: {
  userId: number;
  courseId: number;
  lessonId: number;
}) {
  return prisma.$transaction(async (tx) => {
    // Serialize progression writes per (userId, courseId) so simultaneous
    // duplicate or adjacent-lesson requests cannot read stale completion state.
    const lockKey = `kbc_learning:${params.userId}:${params.courseId}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

    const course = await loadOrderedPublishedCourse(params.courseId, tx);
    if (!course) {
      throw new LearningRuleError(404, "Published course not found.");
    }

    let foundLesson: RawLesson | null = null;
    for (const mod of course.modules) {
      const match = mod.lessons.find((l) => l.id === params.lessonId);
      if (match) {
        foundLesson = match;
        break;
      }
    }

    if (!foundLesson) {
      throw new LearningRuleError(
        404,
        "Lesson not found in this published course.",
      );
    }

    if (!isLessonEligibleForLearning(foundLesson)) {
      throw new LearningRuleError(
        409,
        "Lesson video is not ready for learning.",
      );
    }

    const courseLessonIds = course.modules.flatMap((mod) =>
      mod.lessons.map((lesson) => lesson.id),
    );
    const completedRecords = await getCompletedLessonRecords(
      tx,
      params.userId,
      courseLessonIds,
    );

    const { progression, orderedLessons } = buildProgression({
      course,
      userId: params.userId,
      completedRecords,
    });

    const targetLessonIdStr = String(params.lessonId);
    const targetItem = orderedLessons.find((l) => l.id === targetLessonIdStr);
    if (!targetItem) {
      throw new LearningRuleError(
        404,
        "Lesson not found in this published course.",
      );
    }

    if (targetItem.isCompleted) {
      return {
        alreadyCompleted: true,
        completedLesson: targetItem,
        nextUnlockableLesson: progression.currentUnlockableLesson,
        summary: progression.summary,
      };
    }

    if (!targetItem.isUnlocked) {
      throw new LearningRuleError(
        403,
        "Previous lesson must be completed before completing this lesson.",
      );
    }

    const now = new Date();
    await tx.videoProgress.upsert({
      where: {
        userId_lessonId: {
          userId: params.userId,
          lessonId: params.lessonId,
        },
      },
      create: {
        userId: params.userId,
        lessonId: params.lessonId,
        completed: true,
        completedAt: now,
      },
      update: {
        completed: true,
        completedAt: now,
      },
    });

    const updatedProgression = await getCourseProgression({
      userId: params.userId,
      courseId: course.id,
      db: tx,
    });

    const completedLesson =
      updatedProgression.modules
        .flatMap((m) => m.lessons)
        .find((l) => l.id === targetLessonIdStr) ?? targetItem;

    return {
      alreadyCompleted: false,
      completedLesson,
      nextUnlockableLesson: updatedProgression.currentUnlockableLesson,
      summary: updatedProgression.summary,
    };
  });
}

export type LessonPlaybackResult = {
  courseId: string;
  courseTitle: string;
  studentKey: string;
  lesson: LessonProgressionItem;
  playback: BunnyPlaybackInfo;
};

/** Short-lived embed token; the player re-requests playback to get a fresh one. */
export const STUDENT_PLAYBACK_TOKEN_TTL_SECONDS = 600;

export async function getLessonPlaybackForStudent(params: {
  userId: number;
  courseId: number;
  lessonId: number;
  /** Playback token never outlives the student's enrollment. */
  enrollmentExpiresAt?: Date | null;
}): Promise<LessonPlaybackResult> {
  const course = await loadOrderedPublishedCourse(params.courseId, prisma);
  if (!course) {
    throw new LearningRuleError(404, "Published course not found.");
  }

  let foundLesson: RawLesson | null = null;
  for (const mod of course.modules) {
    const match = mod.lessons.find((l) => l.id === params.lessonId);
    if (match) {
      foundLesson = match;
      break;
    }
  }

  if (!foundLesson) {
    throw new LearningRuleError(
      404,
      "Lesson not found in this published course.",
    );
  }

  if (
    foundLesson.videoStatus === "PROCESSING" &&
    foundLesson.bunnyVideoId?.trim()
  ) {
    const synced = await syncLessonWithBunny({
      id: foundLesson.id,
      bunnyVideoId: foundLesson.bunnyVideoId,
      videoStatus: foundLesson.videoStatus,
      durationSeconds: foundLesson.durationSeconds,
    });
    foundLesson.videoStatus = synced.videoStatus;
    foundLesson.durationSeconds = synced.durationSeconds;
  }

  if (!isLessonEligibleForLearning(foundLesson)) {
    throw new LearningRuleError(
      409,
      foundLesson.videoStatus === "PROCESSING"
        ? "This lesson's video is still being prepared. Please check back shortly."
        : "Lesson video is not ready for playback.",
    );
  }

  const courseLessonIds = course.modules.flatMap((mod) =>
    mod.lessons.map((lesson) => lesson.id),
  );
  const completedRecords = await getCompletedLessonRecords(
    prisma,
    params.userId,
    courseLessonIds,
  );

  const { orderedLessons } = buildProgression({
    course,
    userId: params.userId,
    completedRecords,
  });

  const targetLessonIdStr = String(params.lessonId);
  const targetItem = orderedLessons.find((l) => l.id === targetLessonIdStr);
  if (!targetItem) {
    throw new LearningRuleError(
      404,
      "Lesson not found in this published course.",
    );
  }

  if (!targetItem.isUnlocked) {
    throw new LearningRuleError(
      403,
      "This lesson is locked. Complete preceding lessons first.",
    );
  }

  const playback = getAuthorizedBunnyPlayback(foundLesson.bunnyVideoId!, {
    ttlSeconds: STUDENT_PLAYBACK_TOKEN_TTL_SECONDS,
    maxExpiresAt: params.enrollmentExpiresAt ?? null,
  });

  return {
    courseId: String(course.id),
    courseTitle: course.title,
    studentKey: String(params.userId),
    lesson: targetItem,
    playback,
  };
}
