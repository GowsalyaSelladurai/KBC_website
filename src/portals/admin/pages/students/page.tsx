import StudentManager from "@/portals/admin/components/StudentManager";
import { requireAdminPage } from "@/portals/admin/services/admin-guard";
import { prisma } from "@/shared/services/prisma";
import { parsePositivePageOrDefault } from "@/shared/utils/params";

export const dynamic = "force-dynamic";

const STUDENTS_PAGE_SIZE = 20;

export default async function Page({
  searchParams,
}: {
  searchParams?: { page?: string; search?: string };
}) {
  await requireAdminPage();

  const search = (searchParams?.search ?? "").trim();
  const requestedPage = parsePositivePageOrDefault(searchParams?.page, 1);

  const searchWhere = search
    ? {
        OR: [
          { name: { contains: search, mode: "insensitive" as const } },
          { email: { contains: search, mode: "insensitive" as const } },
          { phone: { contains: search, mode: "insensitive" as const } },
        ],
      }
    : {};

  const where = {
    role: "STUDENT" as const,
    ...searchWhere,
  };

  const [filteredCount, totalStudents, activeStudents, pendingStudents, activeCourses] =
    await Promise.all([
      prisma.user.count({ where }),
      prisma.user.count({ where: { role: "STUDENT" } }),
      prisma.user.count({ where: { role: "STUDENT", status: "ACTIVE" } }),
      prisma.user.count({ where: { role: "STUDENT", status: "PENDING" } }),
      prisma.course.findMany({
        where: { active: true },
        orderBy: { id: "asc" },
        select: { id: true, title: true, durationDays: true },
      }),
    ]);

  const totalPages = Math.max(1, Math.ceil(filteredCount / STUDENTS_PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const now = new Date();

  const studentRows = await prisma.user.findMany({
    where,
    orderBy: [{ id: "desc" }],
    skip: (page - 1) * STUDENTS_PAGE_SIZE,
    take: STUDENTS_PAGE_SIZE,
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      status: true,
      blockedAt: true,
      blockReason: true,
      enrollments: {
        orderBy: { enrolledAt: "desc" },
        select: {
          id: true,
          paymentStatus: true,
          expiresAt: true,
          course: {
            select: {
              id: true,
              title: true,
            },
          },
        },
      },
      courseCaptureRestrictions: {
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          courseId: true,
          status: true,
          attemptCount: true,
          restrictedAt: true,
          lastAttemptAt: true,
          updatedAt: true,
          lastReason: true,
          course: {
            select: {
              title: true,
            },
          },
        },
      },
    },
  });

  const students = studentRows.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone ?? "",
    status: u.status.toLowerCase(),
    blocked_at: u.blockedAt ? u.blockedAt.toISOString() : null,
    block_reason: u.blockReason ?? null,
    courses: u.enrollments
      .filter((e) => e.course !== null)
      .map((e) => ({
        enrollmentId: e.id,
        name: e.course.title,
        active:
          e.paymentStatus === "PAID" &&
          e.expiresAt !== null &&
          e.expiresAt > now,
        payment: e.paymentStatus.toLowerCase(),
      })),
    capture_restrictions: u.courseCaptureRestrictions.map((cr) => ({
      restrictionId: cr.id,
      courseId: cr.courseId,
      courseName: cr.course.title,
      status: cr.status,
      attemptCount: cr.attemptCount,
      restrictedAt: (cr.restrictedAt ?? cr.lastAttemptAt ?? cr.updatedAt).toISOString(),
      lastReason: cr.lastReason ?? null,
    })),
  }));

  const courses = activeCourses.map((c) => ({
    id: c.id,
    name: c.title,
    days: c.durationDays,
  }));

  return (
    <StudentManager
      students={students}
      courses={courses}
      initialSearch={search}
      pagination={{
        page,
        pageSize: STUDENTS_PAGE_SIZE,
        totalCount: filteredCount,
        totalPages,
      }}
      stats={{
        total: totalStudents,
        active: activeStudents,
        pending: pendingStudents,
      }}
    />
  );
}
