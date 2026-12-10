import { unlink } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/shared/services/prisma";

const COURSE_UPLOAD_PREFIX = "/uploads/courses/";
const SAFE_UPLOAD_FILENAME_RE = /^[a-zA-Z0-9._-]+$/;

/**
 * The 22 course images tracked in Git must never be deleted by runtime cleanup.
 */
export const PROTECTED_TRACKED_COURSE_IMAGES: ReadonlySet<string> = new Set([
  "030bf2df-eabf-4e4f-afad-f0344a0fc2a9.jpg",
  "2506b52d-010d-4686-82b9-371fe92229da.jpg",
  "2fe6e122-9910-40d5-9630-1812f5d19fc8.jpg",
  "316878b9-5a71-4d84-8e91-36b4bd644413.png",
  "34edf89d-5dc7-45a1-af1a-fe00cba4acd9.jpg",
  "3f4a9c97-1578-41d9-b079-b45fc213fef5.jpg",
  "3fababb6-ca32-41f5-87c6-0f61b6ff33f6.png",
  "4b794fcd-b073-4646-ab3f-eb8643dfb853.jpg",
  "5590621c-87ca-477a-b1c4-77a27e0cc401.png",
  "67c32c88-eae1-4f16-bdf8-12859d31b14c.jpg",
  "9852972e-ad42-442d-a827-5f0d129255dd.jpg",
  "a80e29dd-effc-47b2-b2f4-e8c06f7ef251.jpg",
  "aa0d95c3-4f7b-41be-9722-24e56746bc94.jpg",
  "ae57ad5c-d37a-412f-b56a-b69334d519d6.jpg",
  "c1770405-8b6d-4e28-9e55-0030bb0ce3d4.jpg",
  "c4063771-1521-4d4c-bfbe-ebfb5002208d.jpg",
  "cbd0fed0-d201-4e21-b2e6-9b6102d18045.jpg",
  "cc41ba7e-61ee-45a1-bb75-902cbe3e2a91.jpg",
  "d0a097bc-4a7a-41c9-89f7-d968ebe9b956.png",
  "f09f13b5-c744-4a1b-a5cd-300d54d07962.jpg",
  "f540d292-fcf5-4e94-9cee-0725f911441e.jpg",
  "fe30f724-1bd9-4aa5-ab1e-da8192fd42ec.jpg",
]);

const globalForImageLock = globalThis as unknown as {
  __kbcCourseImageLocks?: Map<string, Promise<void>>;
};

const imageLockQueues =
  globalForImageLock.__kbcCourseImageLocks ??
  (globalForImageLock.__kbcCourseImageLocks = new Map<string, Promise<void>>());

/**
 * Serializes in-process operations (assignment and cleanup) targeting the same
 * course image filename so reference checks and unlinks cannot interleave.
 */
async function withInProcessImageLock<T>(
  fileName: string,
  fn: () => Promise<T>,
): Promise<T> {
  const prev = imageLockQueues.get(fileName) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => current);
  imageLockQueues.set(fileName, chained);

  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (imageLockQueues.get(fileName) === chained) {
      imageLockQueues.delete(fileName);
    }
  }
}

type AdvisoryLockClient = {
  $executeRaw: (
    query: TemplateStringsArray,
    ...values: unknown[]
  ) => Promise<unknown>;
};

/**
 * Acquires a PostgreSQL transaction-scoped advisory lock for a course upload
 * filename so concurrent DB transactions and cleanups serialize per filename.
 */
export async function acquireCourseImageAdvisoryLock(
  tx: AdvisoryLockClient,
  imageUrl: string | null | undefined,
): Promise<void> {
  const fileName = extractCourseUploadFilename(imageUrl);
  if (!fileName) return;
  const lockKey = `kbc:course-image:${fileName}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
}

/**
 * Wraps an image-assignment operation with the in-process per-filename lock
 * when the target URL is a local `/uploads/courses/<filename>` asset.
 */
export async function withCourseImageAssignmentLock<T>(
  imageUrl: string | null | undefined,
  fn: () => Promise<T>,
): Promise<T> {
  const fileName = extractCourseUploadFilename(imageUrl);
  if (!fileName) {
    return fn();
  }
  return withInProcessImageLock(fileName, fn);
}

export function getCourseUploadDirectory(): string {
  return path.resolve(process.cwd(), "public", "uploads", "courses");
}

export function extractCourseUploadFilename(
  imageUrl: string | null | undefined,
): string | null {
  if (!imageUrl || !imageUrl.startsWith(COURSE_UPLOAD_PREFIX)) {
    return null;
  }
  const fileName = imageUrl.slice(COURSE_UPLOAD_PREFIX.length);
  if (
    !fileName ||
    fileName === "." ||
    fileName === ".." ||
    fileName.includes("..") ||
    !SAFE_UPLOAD_FILENAME_RE.test(fileName)
  ) {
    return null;
  }
  return fileName;
}

export type CleanupCourseImageResult = {
  deleted: boolean;
  reason:
    | "deleted"
    | "unchanged"
    | "invalid_or_external"
    | "protected_tracked_image"
    | "still_referenced"
    | "cleanup_failed";
};

export type CleanupCourseImageDeps = {
  uploadDir?: string;
  countOtherReferences?: (
    imageUrl: string,
    excludeCourseId: number,
  ) => Promise<number>;
  removeFile?: (filePath: string) => Promise<void>;
};

/**
 * Deletes an obsolete local course image ONLY after the course record update
 * has succeeded, serialized per filename (both in-process and via PostgreSQL
 * transaction advisory lock), provided it is not a protected Git-tracked image,
 * is not referenced by any other course, and resolves strictly inside the
 * upload directory. Never throws on cleanup failure.
 */
export async function cleanupReplacedCourseImage(
  params: {
    courseId: number;
    previousImageUrl: string | null | undefined;
    nextImageUrl: string | null | undefined;
  },
  deps?: CleanupCourseImageDeps,
): Promise<CleanupCourseImageResult> {
  const { courseId, previousImageUrl, nextImageUrl } = params;
  if (!previousImageUrl || previousImageUrl === nextImageUrl) {
    return { deleted: false, reason: "unchanged" };
  }

  const fileName = extractCourseUploadFilename(previousImageUrl);
  if (!fileName) {
    return { deleted: false, reason: "invalid_or_external" };
  }

  if (PROTECTED_TRACKED_COURSE_IMAGES.has(fileName)) {
    return { deleted: false, reason: "protected_tracked_image" };
  }

  const uploadDir = path.resolve(deps?.uploadDir ?? getCourseUploadDirectory());
  const targetPath = path.resolve(uploadDir, fileName);
  const rootWithSep = uploadDir.endsWith(path.sep)
    ? uploadDir
    : `${uploadDir}${path.sep}`;

  if (!targetPath.startsWith(rootWithSep)) {
    return { deleted: false, reason: "invalid_or_external" };
  }

  const remove = deps?.removeFile ?? ((p: string) => unlink(p));

  try {
    return await withInProcessImageLock(fileName, async () => {
      if (deps?.countOtherReferences) {
        const refCount = await deps.countOtherReferences(
          previousImageUrl,
          courseId,
        );
        if (refCount > 0) {
          return { deleted: false, reason: "still_referenced" };
        }
        await remove(targetPath);
        return { deleted: true, reason: "deleted" };
      }

      return await prisma.$transaction(async (tx) => {
        await acquireCourseImageAdvisoryLock(tx, previousImageUrl);
        const refCount = await tx.course.count({
          where: {
            imageUrl: previousImageUrl,
            id: { not: courseId },
          },
        });
        if (refCount > 0) {
          return { deleted: false, reason: "still_referenced" };
        }
        await remove(targetPath);
        return { deleted: true, reason: "deleted" };
      });
    });
  } catch (error) {
    console.warn("Best-effort old course image cleanup skipped:", error);
    return { deleted: false, reason: "cleanup_failed" };
  }
}
