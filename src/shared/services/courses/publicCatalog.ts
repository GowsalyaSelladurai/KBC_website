import { revalidateTag, unstable_cache } from "next/cache";
import { prisma } from "@/shared/services/prisma";

export const PUBLIC_COURSES_CACHE_TAG = "public-courses";

export type CachedPublicCourse = {
  id: string;
  courseCode: string;
  title: string;
  description: string;
  imageUrl: string | null;
  duration: string;
  price: number;
  lessonCount: number;
};

/**
 * Short-lived shared cache for the public published course catalog and lesson counts.
 * Never stores user-specific enrollment status.
 */
export const getCachedPublishedCourses = unstable_cache(
  async (): Promise<CachedPublicCourse[]> => {
    const dbCourses = await prisma.course.findMany({
      where: {
        status: "PUBLISHED",
        active: true,
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        courseCode: true,
        title: true,
        description: true,
        imageUrl: true,
        durationDays: true,
        price: true,
        modules: {
          select: {
            _count: { select: { lessons: true } },
          },
        },
      },
    });

    return dbCourses.map((c) => ({
      id: String(c.id),
      courseCode: c.courseCode ?? "",
      title: c.title,
      description: c.description ?? "",
      imageUrl: c.imageUrl,
      duration: c.durationDays === 1 ? "1 Day" : `${c.durationDays} Days`,
      price: Number(c.price),
      lessonCount: c.modules.reduce((sum, m) => sum + m._count.lessons, 0),
    }));
  },
  ["public-courses-catalog"],
  {
    revalidate: 60,
    tags: [PUBLIC_COURSES_CACHE_TAG],
  },
);

/**
 * Invalidates the cached public course catalog after admin course/module/lesson mutations.
 */
export function revalidatePublicCoursesCatalog(): void {
  try {
    revalidateTag(PUBLIC_COURSES_CACHE_TAG);
  } catch {
    // Safe no-op outside a Next.js server request context (e.g., standalone unit tests).
  }
}
