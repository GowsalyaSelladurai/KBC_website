import { redirect } from "next/navigation";
import StudentDashboardClient, {
  type StudentDashboardCourseItem,
  type StudentDashboardRecordingItem,
} from "@/portals/student/components/StudentDashboardClient";
import { getUser } from "@/shared/services/auth";
import { prisma } from "@/shared/services/prisma";

export const dynamic = "force-dynamic";

export default async function StudentPage() {
  const user = await getUser();
  if (!user) {
    redirect("/login");
  }

  if (user.role === "admin") {
    redirect("/admin");
  }

  const userId = Number(user.id);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    redirect("/login");
  }

  const now = Date.now();

  const [enrollments, completedProgress, dbRecordings, certificatesCount] =
    await Promise.all([
    prisma.enrollment.findMany({
      where: {
        userId,
        paymentStatus: "PAID",
      },
      orderBy: { enrolledAt: "desc" },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            description: true,
            imageUrl: true,
            icon: true,
            durationDays: true,
            status: true,
            active: true,
            modules: {
              orderBy: { sortOrder: "asc" },
              select: {
                lessons: {
                  orderBy: { sortOrder: "asc" },
                  select: {
                    id: true,
                    videoStatus: true,
                    bunnyVideoId: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.videoProgress.findMany({
      where: {
        userId,
        completed: true,
      },
      select: {
        lessonId: true,
      },
    }),
    prisma.recording.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        title: true,
        videoUrl: true,
        courseId: true,
        createdAt: true,
      },
    }),
    prisma.certificate.count({
      where: {
        userId,
      },
    }),
  ]);

  const completedLessonIds = new Set(completedProgress.map((p) => p.lessonId));

  const courses: StudentDashboardCourseItem[] = enrollments.map((enrollment) => {
    const eligibleLessonIds = enrollment.course.modules.flatMap((mod) =>
      mod.lessons
        .filter(
          (lesson) =>
            lesson.videoStatus === "READY" &&
            typeof lesson.bunnyVideoId === "string" &&
            lesson.bunnyVideoId.trim().length > 0,
        )
        .map((lesson) => lesson.id),
    );

    const totalLessons = eligibleLessonIds.length;
    const completedLessons = eligibleLessonIds.filter((lessonId) =>
      completedLessonIds.has(lessonId),
    ).length;

    const progress =
      totalLessons > 0
        ? Math.min(100, Math.round((completedLessons / totalLessons) * 100))
        : 0;

    const msLeft = Math.max(0, enrollment.expiresAt.getTime() - now);
    const expired = msLeft <= 0;
    const unavailable =
      enrollment.course.status !== "PUBLISHED" || !enrollment.course.active;
    const completed =
      !unavailable &&
      !expired &&
      totalLessons > 0 &&
      completedLessons >= totalLessons;

    return {
      enrollment: {
        id: enrollment.id,
        msLeft,
        done: completedLessons,
      },
      course: {
        id: enrollment.course.id,
        name: enrollment.course.title,
        description: enrollment.course.description,
        imageUrl: enrollment.course.imageUrl,
        icon: enrollment.course.icon,
        durationDays: enrollment.course.durationDays,
      },
      totalLessons,
      completedLessons,
      progress,
      expired,
      completed,
      unavailable,
    };
  });

  const activePaidCourseIds = new Set(
    courses
      .filter((item) => !item.expired && !item.unavailable)
      .map((item) => item.course.id),
  );
  const activeCourseIdList = Array.from(activePaidCourseIds);

  let liveClassesCount: number | null = null;
  try {
    const nowDate = new Date();
    const [upcomingClasses, activeSessions] = await Promise.all([
      prisma.liveClass.count({
        where: {
          startsAt: { gte: nowDate },
          OR: [
            { courseId: null },
            ...(activeCourseIdList.length > 0
              ? [{ courseId: { in: activeCourseIdList } }]
              : []),
          ],
        },
      }),
      prisma.liveSession.count({
        where: {
          status: { in: ["SCHEDULED", "LIVE"] },
          OR: [
            { seriesId: null },
            {
              series: {
                isActive: true,
                OR: [
                  { courseId: null },
                  ...(activeCourseIdList.length > 0
                    ? [{ courseId: { in: activeCourseIdList } }]
                    : []),
                ],
              },
            },
          ],
        },
      }),
    ]);
    liveClassesCount = upcomingClasses + activeSessions;
  } catch {
    liveClassesCount = null;
  }

  const recordings: StudentDashboardRecordingItem[] = dbRecordings
    .filter((rec) => rec.courseId === null || activePaidCourseIds.has(rec.courseId))
    .map((rec) => ({
      id: rec.id,
      title: rec.title,
      videoUrl: rec.videoUrl,
      dateLabel: rec.createdAt.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      durationLabel: "Recorded session",
    }));

  return (
    <StudentDashboardClient
      studentName={user.name || "Student"}
      courses={courses}
      recordings={recordings}
      liveClassesCount={liveClassesCount}
      certificatesCount={certificatesCount}
    />
  );
}
