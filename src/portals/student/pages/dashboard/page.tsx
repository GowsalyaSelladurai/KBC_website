import { redirect } from "next/navigation";
import StudentDashboardClient, {
  type StudentDashboardCourseItem,
  type StudentDashboardRecordingItem,
} from "@/portals/student/components/StudentDashboardClient";
import StudentFooter from "@/portals/student/components/StudentFooter";
import { getUser } from "@/shared/services/auth";
import { prisma } from "@/shared/services/prisma";

export const dynamic = "force-dynamic";

// ============================================
// SAMPLE STUDENT LEADERBOARD
// ============================================

const sampleLeaderboard = [
  {
    id: 1,
    name: "Priya Sharma",
    completedLessons: 48,
    coursesCompleted: 4,
    points: 4850,
  },
  {
    id: 2,
    name: "Ananya Devi",
    completedLessons: 44,
    coursesCompleted: 4,
    points: 4420,
  },
  {
    id: 3,
    name: "Divya Kumar",
    completedLessons: 39,
    coursesCompleted: 3,
    points: 3950,
  },
  {
    id: 4,
    name: "Sneha Raj",
    completedLessons: 35,
    coursesCompleted: 3,
    points: 3600,
  },
  {
    id: 5,
    name: "Kavitha M",
    completedLessons: 32,
    coursesCompleted: 3,
    points: 3250,
  },
  {
    id: 6,
    name: "Nithya S",
    completedLessons: 29,
    coursesCompleted: 2,
    points: 2950,
  },
  {
    id: 7,
    name: "Harini R",
    completedLessons: 26,
    coursesCompleted: 2,
    points: 2650,
  },
  {
    id: 8,
    name: "Monisha P",
    completedLessons: 23,
    coursesCompleted: 2,
    points: 2300,
  },
  {
    id: 9,
    name: "Keerthana V",
    completedLessons: 20,
    coursesCompleted: 2,
    points: 2050,
  },
  {
    id: 10,
    name: "Swetha K",
    completedLessons: 17,
    coursesCompleted: 1,
    points: 1750,
  },
];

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

  const [
    enrollments,
    completedProgress,
    dbRecordings,
    certificatesCount,
  ] = await Promise.all([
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

  // ============================================
  // COURSE PROGRESS
  // ============================================

  const completedLessonIds = new Set(
    completedProgress.map((p) => p.lessonId),
  );

  const courses: StudentDashboardCourseItem[] = enrollments.map(
    (enrollment) => {
      const eligibleLessonIds = enrollment.course.modules.flatMap(
        (mod) =>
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

      const completedLessons = eligibleLessonIds.filter(
        (lessonId) => completedLessonIds.has(lessonId),
      ).length;

      const progress =
        totalLessons > 0
          ? Math.min(
              100,
              Math.round(
                (completedLessons / totalLessons) * 100,
              ),
            )
          : 0;

      const msLeft = Math.max(
        0,
        enrollment.expiresAt.getTime() - now,
      );

      const expired = msLeft <= 0;

      const unavailable =
        enrollment.course.status !== "PUBLISHED" ||
        !enrollment.course.active;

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
    },
  );

  // ============================================
  // ACTIVE PAID COURSES
  // ============================================

  const activePaidCourseIds = new Set(
    courses
      .filter(
        (item) => !item.expired && !item.unavailable,
      )
      .map((item) => item.course.id),
  );

  const activeCourseIdList = Array.from(activePaidCourseIds);

  // ============================================
  // LIVE CLASSES COUNT
  // ============================================

  let liveClassesCount: number | null = null;

  try {
    const nowDate = new Date();

    const [upcomingClasses, activeSessions] =
      await Promise.all([
        prisma.liveClass.count({
          where: {
            startsAt: { gte: nowDate },
            OR: [
              { courseId: null },
              ...(activeCourseIdList.length > 0
                ? [
                    {
                      courseId: {
                        in: activeCourseIdList,
                      },
                    },
                  ]
                : []),
            ],
          },
        }),

        prisma.liveSession.count({
          where: {
            status: {
              in: ["SCHEDULED", "LIVE"],
            },
            OR: [
              { seriesId: null },
              {
                series: {
                  isActive: true,
                  OR: [
                    { courseId: null },
                    ...(activeCourseIdList.length > 0
                      ? [
                          {
                            courseId: {
                              in: activeCourseIdList,
                            },
                          },
                        ]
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

  // ============================================
  // RECORDINGS
  // ============================================

  const recordings: StudentDashboardRecordingItem[] =
    dbRecordings
      .filter(
        (rec) =>
          rec.courseId === null ||
          activePaidCourseIds.has(rec.courseId),
      )
      .map((rec) => ({
        id: rec.id,
        title: rec.title,
        videoUrl: rec.videoUrl,
        dateLabel: rec.createdAt.toLocaleDateString(
          "en-IN",
          {
            day: "2-digit",
            month: "short",
            year: "numeric",
          },
        ),
        durationLabel: "Recorded session",
      }));

  // ============================================
  // STUDENT DASHBOARD
  // ============================================

  return (
    <>
      <StudentDashboardClient
        studentName={user.name || "Student"}
        courses={courses}
        recordings={recordings}
        liveClassesCount={liveClassesCount}
        certificatesCount={certificatesCount}
        //leaderboard={sampleLeaderboard}
      />

      {/* STUDENT FOOTER - SIDEBAR RESPONSIVE */}
      <div
        className="
          print:hidden
          relative
          z-0
          w-full
          transition-[margin,width]
          duration-500
          ease-in-out
          md:ml-[var(--student-sidebar-width,0px)]
          md:w-[calc(100%-var(--student-sidebar-width,0px))]
        "
      >
        <StudentFooter />
      </div>
    </>
  );
}