import { NextResponse } from "next/server";
import { route, ok } from "@/shared/utils/api";
import { getUser } from "@/shared/services/auth";
import { prisma } from "@/shared/services/prisma";
import {
  checkRateLimit,
  getClientIp,
  rateLimitHeaders,
} from "@/shared/services/rateLimit";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`enroll-courses:${ip}`, 60, 5 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again shortly." },
      { status: 429, headers: rateLimitHeaders(limit.retryAfterSeconds) },
    );
  }
  const [user, courses] = await Promise.all([
    getUser(),
    prisma.course.findMany({
      where: {
        status: "PUBLISHED",
        active: true,
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        courseCode: true,
        title: true,
        durationDays: true,
        price: true,
        imageUrl: true,
      },
    }),
  ]);

  const activeEnrolledIds = new Set<number>();
  if (
    user &&
    user.role === "student" &&
    Number.isInteger(Number(user.id)) &&
    Number(user.id) > 0
  ) {
    const enrollments = await prisma.enrollment.findMany({
      where: {
        userId: Number(user.id),
        paymentStatus: "PAID",
        expiresAt: { gt: new Date() },
      },
      select: { courseId: true },
    });
    for (const e of enrollments) {
      activeEnrolledIds.add(e.courseId);
    }
  }

  const eligibleCourses = courses
    .filter((c) => !activeEnrolledIds.has(c.id))
    .map((c) => ({
      id: c.id,
      courseCode: c.courseCode ?? null,
      title: c.title,
      durationDays: c.durationDays,
      price: Number(c.price),
      imageUrl: c.imageUrl,
    }));

  return ok({ courses: eligibleCourses });
});
