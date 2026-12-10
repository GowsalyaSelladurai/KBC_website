import { prisma } from "@/shared/services/prisma";
import { revalidatePublicCoursesCatalog } from "@/shared/services/courses/publicCatalog";
import { syncModulesProcessingLessons } from "@/shared/services/bunny";
import type { validateCreateCourse } from "@/portals/admin/services/courses/validation";
import type {
  AdminCourseCategory,
  AdminCourseSort,
  AdminCourseStatusFilter,
} from "@/shared/utils/params";

export type ValidatedCourseData = Extract<
  ReturnType<typeof validateCreateCourse>,
  { success: true }
>["data"] & { durationDays: number };
import {
  acquireCourseImageAdvisoryLock,
  cleanupReplacedCourseImage,
  withCourseImageAssignmentLock,
} from "@/portals/admin/services/courses/courseImageCleanup";

export const COURSE_DETAIL_INCLUDE = {
  learningPoints: {
    orderBy: { sortOrder: "asc" as const },
  },
  modules: {
    orderBy: { sortOrder: "asc" as const },
    include: {
      lessons: {
        orderBy: { sortOrder: "asc" as const },
      },
    },
  },
} as const;

export function serializeCourse<T extends { durationDays: number }>(course: T) {
  return {
    ...course,
    duration:
      course.durationDays === 1
        ? "1 Day"
        : `${course.durationDays} Days`,
  };
}

function keywordMatchWhere(keywords: string[]) {
  return {
    OR: keywords.flatMap((kw) => [
      { title: { contains: kw, mode: "insensitive" as const } },
      { courseCode: { contains: kw, mode: "insensitive" as const } },
      { description: { contains: kw, mode: "insensitive" as const } },
    ]),
  };
}

const NON_MAKEUP_CATEGORY_KEYWORDS = [
  "hair",
  "nail",
  "skin",
  "facial",
  "bridal",
  "wedding",
  "saree",
  "drape",
  "styling",
];

function buildCategoryWhere(category?: AdminCourseCategory | null) {
  switch (category) {
    case "Hair Styling":
      return keywordMatchWhere(["hair"]);
    case "Nail Art":
      return keywordMatchWhere(["nail"]);
    case "Skincare":
      return keywordMatchWhere(["skin", "facial"]);
    case "Bridal Makeup":
      return keywordMatchWhere(["bridal", "wedding"]);
    case "Styling & Draping":
      return keywordMatchWhere(["saree", "drape", "styling"]);
    case "Makeup":
      return { NOT: keywordMatchWhere(NON_MAKEUP_CATEGORY_KEYWORDS) };
    default:
      return null;
  }
}

function buildAdminCourseOrderBy(sortBy?: AdminCourseSort | null) {
  switch (sortBy) {
    case "oldest":
      return [{ createdAt: "asc" as const }, { id: "asc" as const }];
    case "price-asc":
      return [{ price: "asc" as const }, { id: "desc" as const }];
    case "price-desc":
      return [{ price: "desc" as const }, { id: "desc" as const }];
    default:
      return [{ createdAt: "desc" as const }, { id: "desc" as const }];
  }
}

export async function listAdminCourses(params: {
  search?: string;
  status?: AdminCourseStatusFilter | null;
  category?: AdminCourseCategory | null;
  sortBy?: AdminCourseSort | null;
  page: number;
  pageSize: number;
}) {
  const summaryConditions: Array<Record<string, unknown>> = [];

  if (params.search) {
    summaryConditions.push(keywordMatchWhere([params.search]));
  }

  const categoryWhere = buildCategoryWhere(params.category);
  if (categoryWhere) {
    summaryConditions.push(categoryWhere);
  }

  const summaryWhere =
    summaryConditions.length > 0 ? { AND: summaryConditions } : {};

  const andConditions: Array<Record<string, unknown>> = [...summaryConditions];

  if (params.status === "ALL") {
    andConditions.push({ status: { not: "ARCHIVED" } });
  } else if (params.status) {
    andConditions.push({ status: params.status });
  }

  const where = andConditions.length > 0 ? { AND: andConditions } : {};

  const [totalCount, courses, publishedCount, draftCount, lessonsCount] =
    await Promise.all([
      prisma.course.count({ where }),
      prisma.course.findMany({
        where,
        include: COURSE_DETAIL_INCLUDE,
        orderBy: buildAdminCourseOrderBy(params.sortBy),
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
      }),
      prisma.course.count({
        where: { ...summaryWhere, status: "PUBLISHED" },
      }),
      prisma.course.count({
        where: { ...summaryWhere, status: "DRAFT" },
      }),
      prisma.lesson.count({
        where: {
          module: {
            course: where,
          },
        },
      }),
    ]);

  return {
    courses: courses.map(serializeCourse),
    pagination: {
      page: params.page,
      pageSize: params.pageSize,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / params.pageSize)),
    },
    summary: {
      total: publishedCount + draftCount,
      published: publishedCount,
      draft: draftCount,
      lessons: lessonsCount,
    },
  };
}

export async function createAdminCourse(data: ValidatedCourseData) {
  const nextImageUrl = data.imageUrl || null;
  const course = await withCourseImageAssignmentLock(nextImageUrl, () =>
    prisma.$transaction(async (tx) => {
      await acquireCourseImageAdvisoryLock(tx, nextImageUrl);
      return tx.course.create({
        data: {
          courseCode: data.courseCode,
          title: data.title,
          description: data.description || null,
          imageUrl: nextImageUrl,
          durationDays: data.durationDays,
          price: data.price,
          learningPoints: {
            create: (data.learningPoints ?? []).map((content, index) => ({
              content,
              sortOrder: index,
            })),
          },
          ...(data.modules && data.modules.length > 0
            ? {
                modules: {
                  create: data.modules.map((mod, modIndex) => ({
                    title: mod.title,
                    sortOrder: modIndex,
                    lessons: {
                      create: mod.lessons.map((lesson, lessonIndex) => ({
                        title: lesson.title,
                        description: lesson.description || null,
                        sortOrder: lessonIndex,
                        durationSeconds: lesson.durationSeconds ?? null,
                        isPreview: Boolean(lesson.isPreview),
                        bunnyVideoId: lesson.bunnyVideoId || null,
                        videoStatus: lesson.videoStatus || "NOT_UPLOADED",
                      })),
                    },
                  })),
                },
              }
            : {}),
        },
        include: COURSE_DETAIL_INCLUDE,
      });
    }),
  );

  revalidatePublicCoursesCatalog();
  return serializeCourse(course);
}

export async function getAdminCourseById(courseId: number) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: COURSE_DETAIL_INCLUDE,
  });

  if (!course) {
    return null;
  }

  const syncedModules = await syncModulesProcessingLessons(course.modules, {
    concurrency: 4,
    maxLessons: 20,
  });

  return serializeCourse({ ...course, modules: syncedModules });
}

export async function updateAdminCourse(params: {
  courseId: number;
  data: ValidatedCourseData;
  existingModules: Array<{
    id: number;
    lessons: Array<{ id: number }>;
  }>;
}) {
  const { courseId, data, existingModules } = params;

  const { previousImageUrl, updatedCourse } =
    await withCourseImageAssignmentLock(data.imageUrl, () =>
      prisma.$transaction(async (tx) => {
        await acquireCourseImageAdvisoryLock(tx, data.imageUrl);
        const currentCourse = await tx.course.findUnique({
          where: { id: courseId },
          select: { imageUrl: true },
        });
        if (!currentCourse) {
          return { previousImageUrl: null, updatedCourse: null };
        }

        await tx.courseLearningPoint.deleteMany({
          where: { courseId },
        });

        if (data.modules !== undefined) {
          const existingModuleIds = new Set(existingModules.map((m) => m.id));
          const keptModuleIds = data.modules
            .map((m) => m.id)
            .filter(
              (id): id is number =>
                typeof id === "number" && existingModuleIds.has(id),
            );

          await tx.module.deleteMany({
            where: {
              courseId,
              id: { notIn: keptModuleIds },
            },
          });

          for (let modIndex = 0; modIndex < data.modules.length; modIndex++) {
            const mod = data.modules[modIndex];
            const isExistingMod =
              mod.id !== undefined && existingModuleIds.has(mod.id);

            if (isExistingMod && mod.id !== undefined) {
              const existingMod = existingModules.find((m) => m.id === mod.id);
              const existingLessonIds = new Set(
                (existingMod?.lessons ?? []).map((l) => l.id),
              );
              const keptLessonIds = mod.lessons
                .map((l) => l.id)
                .filter(
                  (id): id is number =>
                    typeof id === "number" && existingLessonIds.has(id),
                );

              await tx.lesson.deleteMany({
                where: {
                  moduleId: mod.id,
                  id: { notIn: keptLessonIds },
                },
              });

              await tx.module.update({
                where: { id: mod.id },
                data: {
                  title: mod.title,
                  sortOrder: modIndex,
                },
              });

              for (
                let lessonIndex = 0;
                lessonIndex < mod.lessons.length;
                lessonIndex++
              ) {
                const lesson = mod.lessons[lessonIndex];
                const isExistingLesson =
                  lesson.id !== undefined && existingLessonIds.has(lesson.id);

                if (isExistingLesson && lesson.id !== undefined) {
                  await tx.lesson.update({
                    where: { id: lesson.id },
                    data: {
                      title: lesson.title,
                      description: lesson.description || null,
                      sortOrder: lessonIndex,
                      durationSeconds: lesson.durationSeconds ?? null,
                      isPreview: Boolean(lesson.isPreview),
                      bunnyVideoId: lesson.bunnyVideoId || null,
                      videoStatus: lesson.videoStatus || "NOT_UPLOADED",
                    },
                  });
                } else {
                  await tx.lesson.create({
                    data: {
                      moduleId: mod.id,
                      title: lesson.title,
                      description: lesson.description || null,
                      sortOrder: lessonIndex,
                      durationSeconds: lesson.durationSeconds ?? null,
                      isPreview: Boolean(lesson.isPreview),
                      bunnyVideoId: lesson.bunnyVideoId || null,
                      videoStatus: lesson.videoStatus || "NOT_UPLOADED",
                    },
                  });
                }
              }
            } else {
              await tx.module.create({
                data: {
                  courseId,
                  title: mod.title,
                  sortOrder: modIndex,
                  lessons: {
                    create: mod.lessons.map((lesson, lessonIndex) => ({
                      title: lesson.title,
                      description: lesson.description || null,
                      sortOrder: lessonIndex,
                      durationSeconds: lesson.durationSeconds ?? null,
                      isPreview: Boolean(lesson.isPreview),
                      bunnyVideoId: lesson.bunnyVideoId || null,
                      videoStatus: lesson.videoStatus || "NOT_UPLOADED",
                    })),
                  },
                },
              });
            }
          }
        }

        const updated = await tx.course.update({
          where: { id: courseId },
          data: {
            courseCode: data.courseCode,
            title: data.title,
            description: data.description || null,
            imageUrl: data.imageUrl || null,
            durationDays: data.durationDays,
            price: data.price,
            learningPoints: {
              create: (data.learningPoints ?? []).map((content, index) => ({
                content,
                sortOrder: index,
              })),
            },
          },
          include: COURSE_DETAIL_INCLUDE,
        });

        return {
          previousImageUrl: currentCourse.imageUrl,
          updatedCourse: updated,
        };
      }),
    );

  if (!updatedCourse) {
    return null;
  }

  const syncedModules = await syncModulesProcessingLessons(
    updatedCourse.modules,
    { concurrency: 4, maxLessons: 20 },
  );

  await cleanupReplacedCourseImage({
    courseId,
    previousImageUrl,
    nextImageUrl: updatedCourse.imageUrl,
  });

  revalidatePublicCoursesCatalog();
  return serializeCourse({ ...updatedCourse, modules: syncedModules });
}

export async function deleteAdminCourse(courseId: number): Promise<boolean> {
  const existingCourse = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true },
  });

  if (!existingCourse) {
    return false;
  }

  // Prisma schema defines onDelete: Cascade on CourseLearningPoint, Module, and Lesson.
  // Bunny Stream videos are intentionally retained and not deleted here.
  await prisma.course.delete({
    where: { id: courseId },
  });

  revalidatePublicCoursesCatalog();
  return true;
}
