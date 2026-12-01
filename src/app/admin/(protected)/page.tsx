import AdminDashboardClient from "@/components/admin/AdminDashboardClient";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function ProtectedAdminDashboardPage() {
  const [totalCourses, publishedCourses, draftCourses, totalLessons, recent] =
    await Promise.all([
      prisma.course.count({ where: { status: { not: "ARCHIVED" } } }),
      prisma.course.count({ where: { status: "PUBLISHED" } }),
      prisma.course.count({ where: { status: "DRAFT" } }),
      prisma.lesson.count({
        where: { module: { course: { status: { not: "ARCHIVED" } } } },
      }),
      prisma.course.findMany({
        where: { status: { not: "ARCHIVED" } },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          courseCode: true,
          title: true,
          status: true,
          price: true,
          modules: {
            select: {
              _count: { select: { lessons: true } },
            },
          },
        },
      }),
    ]);

  const recentCourses = recent.map((c) => ({
    id: c.id,
    courseCode: c.courseCode,
    title: c.title,
    status: c.status,
    price: Number(c.price),
    moduleCount: c.modules.length,
    lessonCount: c.modules.reduce((sum, m) => sum + m._count.lessons, 0),
  }));

  return (
    <AdminDashboardClient
      stats={{
        totalCourses,
        publishedCourses,
        draftCourses,
        totalLessons,
      }}
      recentCourses={recentCourses}
    />
  );
}
