import crypto from "node:crypto";
import { prisma } from "@/shared/services/prisma";
import { computeEmbedTokenExpiry } from "@/shared/services/bunnyToken";
import {
  isBunnyVideoFailedStatus,
  mapBunnyStatusToVideoStatus,
  type MappedVideoStatus,
} from "./bunnyStatus";

export { isBunnyVideoFailedStatus, mapBunnyStatusToVideoStatus };
export type { MappedVideoStatus };

const BUNNY_API_BASE = "https://video.bunnycdn.com";

export type BunnyVideoDetails = {
  guid?: string;
  title?: string;
  status?: number;
  length?: number;
  encodeProgress?: number;
};

export function getBunnyConfig() {
  const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID;
  const apiKey = process.env.BUNNY_STREAM_API_KEY;

  if (!libraryId || !apiKey) {
    throw new Error("Bunny Stream environment variables are missing");
  }

  return { libraryId, apiKey };
}

export function getBunnyEmbedUrl(libraryId: string, videoId: string): string {
  return `https://iframe.mediadelivery.net/embed/${libraryId}/${videoId}?autoplay=false&preload=true`;
}

export type BunnyPlaybackInfo = {
  embedUrl: string;
  tokenProtected: boolean;
  expiresAt: string | null;
  securityNote: string;
};

/**
 * Builds a playback embed URL for an already-authorized lesson video.
 * Keeps Bunny Stream credentials strictly server-side.
 *
 * When `BUNNY_STREAM_TOKEN_SECURITY_KEY` (or `BUNNY_TOKEN_KEY`) is configured,
 * signs the Bunny Stream Embed View URL with SHA-256(`key + videoId + expires`).
 */
export function getAuthorizedBunnyPlayback(
  videoId: string,
  options?: { ttlSeconds?: number; maxExpiresAt?: Date | null },
): BunnyPlaybackInfo {
  const { libraryId } = getBunnyConfig();
  const tokenKey =
    process.env.BUNNY_STREAM_TOKEN_SECURITY_KEY?.trim() ||
    process.env.BUNNY_TOKEN_KEY?.trim() ||
    "";

  if (!tokenKey) {
    return {
      embedUrl: getBunnyEmbedUrl(libraryId, videoId),
      tokenProtected: false,
      expiresAt: null,
      securityNote:
        "Bunny Stream Token Authentication is not configured; playback URL is not token-signed.",
    };
  }

  const expires = computeEmbedTokenExpiry({
    nowSec: Math.floor(Date.now() / 1000),
    ttlSeconds: options?.ttlSeconds,
    maxExpiresAt: options?.maxExpiresAt,
  });

  const token = crypto
    .createHash("sha256")
    .update(`${tokenKey}${videoId}${expires}`)
    .digest("hex");

  return {
    embedUrl: `https://iframe.mediadelivery.net/embed/${libraryId}/${videoId}?token=${token}&expires=${expires}&autoplay=false&preload=true`,
    tokenProtected: true,
    expiresAt: new Date(expires * 1000).toISOString(),
    securityNote:
      "Bunny Stream Embed View Token Authentication is enabled for this playback URL.",
  };
}

export async function createBunnyVideo(title: string) {
  const { libraryId, apiKey } = getBunnyConfig();

  const response = await fetch(
    `${BUNNY_API_BASE}/library/${libraryId}/videos`,
    {
      method: "POST",
      headers: {
        AccessKey: apiKey,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Bunny API error (${response.status}): ${errorText}`);
  }

  const video = await response.json();

  return {
    libraryId,
    videoId: video.guid as string,
    title: video.title as string,
  };
}

export class BunnyApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function getBunnyVideo(videoId: string) {
  const { libraryId, apiKey } = getBunnyConfig();

  const response = await fetch(
    `${BUNNY_API_BASE}/library/${libraryId}/videos/${videoId}`,
    {
      headers: {
        AccessKey: apiKey,
        Accept: "application/json",
      },
      cache: "no-store",
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new BunnyApiError(
      response.status,
      `Bunny API error (${response.status}): ${errorText}`,
    );
  }

  return await response.json();
}

export async function getBunnyVideoOptional(videoId: string) {
  try {
    return await getBunnyVideo(videoId);
  } catch (err) {
    if (err instanceof BunnyApiError && err.status === 404) {
      return null;
    }
    throw err;
  }
}

export async function deleteBunnyVideo(videoId: string): Promise<boolean> {
  try {
    const { libraryId, apiKey } = getBunnyConfig();

    const response = await fetch(
      `${BUNNY_API_BASE}/library/${libraryId}/videos/${videoId}`,
      {
        method: "DELETE",
        headers: {
          AccessKey: apiKey,
          Accept: "application/json",
        },
      }
    );

    // 200/204 means deleted; 404 means video does not exist / already deleted on Bunny CDN.
    // In both cases, the video no longer exists on Bunny CDN.
    if (response.ok || response.status === 404) {
      return true;
    }

    const errorText = await response.text().catch(() => "");
    console.error(`Bunny video delete failed (${response.status}):`, errorText);
    return false;
  } catch (error) {
    console.error(`Failed to delete Bunny video ${videoId}:`, error);
    return false;
  }
}

export function extractBunnyDurationSeconds(
  bunnyVideo: BunnyVideoDetails | null | undefined,
  fallback: number | null = null,
): number | null {
  if (
    bunnyVideo &&
    typeof bunnyVideo.length === "number" &&
    Number.isFinite(bunnyVideo.length) &&
    bunnyVideo.length > 0
  ) {
    return Math.max(1, Math.round(bunnyVideo.length));
  }
  return fallback;
}

export type LessonSyncInput = {
  id: number;
  bunnyVideoId: string | null;
  videoStatus: MappedVideoStatus;
  durationSeconds: number | null;
};

export type LessonSyncResult = {
  lessonId: number;
  videoStatus: MappedVideoStatus;
  durationSeconds: number | null;
  bunnyStatus: number | null;
  existsOnBunny: boolean;
  updated: boolean;
  syncFailed: boolean;
};

export type BunnySyncDeps = {
  getVideo?: (videoId: string) => Promise<BunnyVideoDetails | null>;
  updateLesson?: (
    lessonId: number,
    data: { videoStatus?: MappedVideoStatus; durationSeconds?: number | null },
  ) => Promise<unknown>;
};

function needsDurationBackfill(lesson: LessonSyncInput): boolean {
  return (
    lesson.videoStatus === "READY" &&
    (lesson.durationSeconds === null || lesson.durationSeconds <= 0)
  );
}

/**
 * Fetches authoritative Bunny Stream status for a lesson's committed `bunnyVideoId`
 * and updates PostgreSQL idempotently when status or duration changes.
 * On temporary Bunny/network errors, preserves existing database status and duration.
 */
export async function syncLessonWithBunny(
  lesson: LessonSyncInput,
  options?: { force?: boolean; deps?: BunnySyncDeps },
): Promise<LessonSyncResult> {
  const videoId = lesson.bunnyVideoId?.trim();
  if (!videoId) {
    return {
      lessonId: lesson.id,
      videoStatus: lesson.videoStatus,
      durationSeconds: lesson.durationSeconds,
      bunnyStatus: null,
      existsOnBunny: false,
      updated: false,
      syncFailed: false,
    };
  }

  if (
    !options?.force &&
    lesson.videoStatus !== "PROCESSING" &&
    !needsDurationBackfill(lesson)
  ) {
    return {
      lessonId: lesson.id,
      videoStatus: lesson.videoStatus,
      durationSeconds: lesson.durationSeconds,
      bunnyStatus: null,
      existsOnBunny: true,
      updated: false,
      syncFailed: false,
    };
  }

  const fetchVideo = options?.deps?.getVideo ?? getBunnyVideoOptional;
  const persistLesson =
    options?.deps?.updateLesson ??
    ((lessonId: number, data) =>
      prisma.lesson.update({
        where: { id: lessonId },
        data,
      }));

  try {
    const bunnyVideo = (await fetchVideo(videoId)) as BunnyVideoDetails | null;

    if (!bunnyVideo) {
      const nextStatus: MappedVideoStatus =
        lesson.videoStatus === "READY" ? "READY" : "FAILED";
      let updated = false;
      if (nextStatus !== lesson.videoStatus) {
        await persistLesson(lesson.id, { videoStatus: nextStatus });
        updated = true;
      }
      return {
        lessonId: lesson.id,
        videoStatus: nextStatus,
        durationSeconds: lesson.durationSeconds,
        bunnyStatus: null,
        existsOnBunny: false,
        updated,
        syncFailed: false,
      };
    }

    const nextStatus = mapBunnyStatusToVideoStatus(
      bunnyVideo.status,
      lesson.videoStatus,
    );
    const nextDuration = extractBunnyDurationSeconds(
      bunnyVideo,
      lesson.durationSeconds,
    );

    let updated = false;
    if (
      nextStatus !== lesson.videoStatus ||
      nextDuration !== lesson.durationSeconds
    ) {
      await persistLesson(lesson.id, {
        videoStatus: nextStatus,
        durationSeconds: nextDuration,
      });
      updated = true;
    }

    return {
      lessonId: lesson.id,
      videoStatus: nextStatus,
      durationSeconds: nextDuration,
      bunnyStatus:
        typeof bunnyVideo.status === "number" ? bunnyVideo.status : null,
      existsOnBunny: true,
      updated,
      syncFailed: false,
    };
  } catch (error) {
    console.error(
      `Bunny sync failed for lesson ${lesson.id} (${videoId}); preserving DB status ${lesson.videoStatus}:`,
      error,
    );
    return {
      lessonId: lesson.id,
      videoStatus: lesson.videoStatus,
      durationSeconds: lesson.durationSeconds,
      bunnyStatus: null,
      existsOnBunny: true,
      updated: false,
      syncFailed: true,
    };
  }
}

/**
 * Synchronizes stale PROCESSING lessons with bounded concurrency.
 * Never calls Bunny for READY, NOT_UPLOADED, or FAILED lessons.
 */
export async function syncProcessingLessonsBatch(
  lessons: LessonSyncInput[],
  options?: { concurrency?: number; maxLessons?: number },
): Promise<Map<number, LessonSyncResult>> {
  const results = new Map<number, LessonSyncResult>();
  const concurrency = Math.max(1, options?.concurrency ?? 4);
  const maxLessons = Math.max(1, options?.maxLessons ?? 20);

  const candidates = lessons
    .filter(
      (lesson) =>
        (lesson.videoStatus === "PROCESSING" || needsDurationBackfill(lesson)) &&
        typeof lesson.bunnyVideoId === "string" &&
        lesson.bunnyVideoId.trim().length > 0,
    )
    .slice(0, maxLessons);

  for (let i = 0; i < candidates.length; i += concurrency) {
    const chunk = candidates.slice(i, i + concurrency);
    const settled = await Promise.all(
      chunk.map((lesson) => syncLessonWithBunny(lesson)),
    );
    for (const item of settled) {
      results.set(item.lessonId, item);
    }
  }

  return results;
}

/**
 * Synchronizes any PROCESSING lessons across course modules with Bunny Stream
 * and returns modules with updated videoStatus and durationSeconds.
 * No-ops immediately when no lessons are in PROCESSING state.
 */
export async function syncModulesProcessingLessons<
  TLesson extends LessonSyncInput,
  TModule extends { lessons: TLesson[] },
>(
  modules: TModule[],
  options?: { concurrency?: number; maxLessons?: number },
): Promise<TModule[]> {
  const processingLessons = modules
    .flatMap((mod) => mod.lessons)
    .filter(
      (lesson) =>
        (lesson.videoStatus === "PROCESSING" || needsDurationBackfill(lesson)) &&
        typeof lesson.bunnyVideoId === "string" &&
        lesson.bunnyVideoId.trim().length > 0,
    );

  if (processingLessons.length === 0) {
    return modules;
  }

  const syncedMap = await syncProcessingLessonsBatch(processingLessons, options);
  if (syncedMap.size === 0) {
    return modules;
  }

  return modules.map((mod) => ({
    ...mod,
    lessons: mod.lessons.map((lesson) => {
      const synced = syncedMap.get(lesson.id);
      if (!synced) return lesson;
      return {
        ...lesson,
        videoStatus: synced.videoStatus,
        durationSeconds: synced.durationSeconds,
      };
    }),
  }));
}

export type DurationReconciliationItem = {
  lessonId: number;
  bunnyVideoId: string;
  previousDurationSeconds: number | null;
  bunnyDurationSeconds: number | null;
  updated: boolean;
  syncFailed: boolean;
};

/**
 * Reconciles `durationSeconds` for existing READY Bunny lessons with bounded concurrency.
 * Never overwrites valid durations with 0/null and never calls Bunny during student playback.
 */
export async function reconcileReadyLessonDurations(options?: {
  courseId?: number;
  lessonIds?: number[];
  dryRun?: boolean;
  concurrency?: number;
  maxLessons?: number;
  deps?: BunnySyncDeps;
}): Promise<DurationReconciliationItem[]> {
  const maxLessons = Math.max(1, options?.maxLessons ?? 50);
  const concurrency = Math.max(1, options?.concurrency ?? 4);

  const lessons = await prisma.lesson.findMany({
    where: {
      videoStatus: "READY",
      bunnyVideoId: { not: null },
      ...(options?.lessonIds?.length ? { id: { in: options.lessonIds } } : {}),
      ...(options?.courseId
        ? {
            OR: [
              { courseId: options.courseId },
              { module: { courseId: options.courseId } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      bunnyVideoId: true,
      videoStatus: true,
      durationSeconds: true,
    },
    orderBy: { id: "asc" },
    take: maxLessons,
  });

  const results: DurationReconciliationItem[] = [];
  const fetchVideo = options?.deps?.getVideo ?? getBunnyVideoOptional;

  for (let i = 0; i < lessons.length; i += concurrency) {
    const chunk = lessons.slice(i, i + concurrency);
    const settled = await Promise.all(
      chunk.map(async (lesson): Promise<DurationReconciliationItem> => {
        const videoId = lesson.bunnyVideoId?.trim() ?? "";
        if (!videoId) {
          return {
            lessonId: lesson.id,
            bunnyVideoId: "",
            previousDurationSeconds: lesson.durationSeconds,
            bunnyDurationSeconds: null,
            updated: false,
            syncFailed: false,
          };
        }

        if (options?.dryRun) {
          try {
            const bv = (await fetchVideo(videoId)) as BunnyVideoDetails | null;
            return {
              lessonId: lesson.id,
              bunnyVideoId: videoId,
              previousDurationSeconds: lesson.durationSeconds,
              bunnyDurationSeconds: extractBunnyDurationSeconds(bv, null),
              updated: false,
              syncFailed: false,
            };
          } catch {
            return {
              lessonId: lesson.id,
              bunnyVideoId: videoId,
              previousDurationSeconds: lesson.durationSeconds,
              bunnyDurationSeconds: null,
              updated: false,
              syncFailed: true,
            };
          }
        }

        const synced = await syncLessonWithBunny(lesson, {
          force: true,
          deps: options?.deps,
        });
        return {
          lessonId: lesson.id,
          bunnyVideoId: videoId,
          previousDurationSeconds: lesson.durationSeconds,
          bunnyDurationSeconds: synced.durationSeconds,
          updated: synced.updated,
          syncFailed: synced.syncFailed,
        };
      }),
    );
    results.push(...settled);
  }

  return results;
}
