import { redirect } from "next/navigation";
import StudentDashboardClient, {
  type StudentDashboardCourseItem,
  type StudentDashboardRecordingItem,
} from "@/components/Student/StudentDashboardClient";
import { getUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function StudentPage() {
  const user = await getUser();
  if (!user) {
    redirect("/login");
  }

  const now = new Date();

  const enrollments = await prisma.enrollment.findMany({
    where: {
      userId: user.id,
      paymentStatus: "PAID",
    },
    orderBy: { enrolledAt: "desc" },
    select: {
      id: true,
      expiresAt: true,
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
            select: {
              lessons: {
                select: { id: true },
              },
            },
          },
        },
      },
    },
  });

  const allLessonIds = enrollments.flatMap((row) =>
    row.course.modules.flatMap((mod) => mod.lessons.map((l) => l.id)),
  );

  const completedRows =
    allLessonIds.length > 0
      ? await prisma.videoProgress.findMany({
          where: {
            userId: user.id,
            lessonId: { in: allLessonIds },
            completed: true,
          },
          select: { lessonId: true },
        })
      : [];

  const completedLessonIds = new Set(completedRows.map((c) => c.lessonId));

  const courses: StudentDashboardCourseItem[] = enrollments.map((row) => {
    const courseLessonIds = row.course.modules.flatMap((mod) =>
      mod.lessons.map((l) => l.id),
    );
    const totalLessons = courseLessonIds.length;
    const completedLessons = courseLessonIds.filter((lid) =>
      completedLessonIds.has(lid),
    ).length;
    const progress =
      totalLessons > 0
        ? Math.min(100, Math.round((completedLessons / totalLessons) * 100))
        : 0;
    const msLeft = Math.max(0, row.expiresAt.getTime() - now.getTime());
    const expired = msLeft <= 0;
    const unavailable = !row.course.active || row.course.status !== "PUBLISHED";

    return {
      enrollment: {
        id: row.id,
        msLeft,
        done: completedLessons,
      },
      course: {
        id: row.course.id,
        name: row.course.title,
        description: row.course.description,
        imageUrl: row.course.imageUrl,
        icon: row.course.icon,
        durationDays: row.course.durationDays,
      },
      totalLessons,
      completedLessons,
      progress,
      expired,
      completed: totalLessons > 0 && completedLessons >= totalLessons,
      unavailable,
    };
  });

  const activeCourseIds = courses
    .filter((c) => !c.expired && !c.unavailable)
    .map((c) => c.course.id);

  const dbRecordings =
    activeCourseIds.length > 0
      ? await prisma.recording.findMany({
          where: {
            courseId: { in: activeCourseIds },
          },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            title: true,
            videoUrl: true,
            createdAt: true,
          },
        })
      : [];

  const recordings: StudentDashboardRecordingItem[] = dbRecordings.map(
    (rec) => ({
      id: rec.id,
      title: rec.title,
      videoUrl: rec.videoUrl,
      dateLabel: rec.createdAt.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
      durationLabel: "Recorded session",
    }),
  );

  return (
    <StudentDashboardClient
      studentName={user.name}
      courses={courses}
      recordings={recordings}
    />
  );
}
