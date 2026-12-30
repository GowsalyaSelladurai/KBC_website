
import { NextResponse } from "next/server";
import { prisma } from "@/shared/services/prisma";
import { getUser } from "@/shared/services/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_DURATION_MINUTES = 600;

export async function GET() {
  try {
    // Get logged-in user from secure session cookie
    const user = await getUser();

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Please log in again." },
        { status: 401 }
      );
    }

    if (user.role !== "student") {
      return NextResponse.json(
        { success: false, message: "Student access only." },
        { status: 403 }
      );
    }

    const now = Date.now();
    const currentDate = new Date(now);

    const earliestStart = new Date(
      now - MAX_DURATION_MINUTES * 60 * 1000
    );

    // Get only this student's valid, paid enrollments
    const enrollments = await prisma.enrollment.findMany({
      where: {
        userId: user.id,
        paymentStatus: "PAID",
        expiresAt: {
          gte: currentDate,
        },
      },
      select: {
        courseId: true,
      },
    });

    const enrolledCourseIds = enrollments.map(
      (enrollment) => enrollment.courseId
    );

    // No active enrollment means no live classes
    if (enrolledCourseIds.length === 0) {
      return NextResponse.json({
        success: true,
        data: [],
      });
    }

    const liveClasses = await prisma.liveClassSeries.findMany({
      where: {
        isActive: true,
        courseId: {
          in: enrolledCourseIds,
        },
        course: {
          is: {
            active: true,
            status: "PUBLISHED",
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        publicId: true,
        title: true,
        description: true,
        frequency: true,
        course: {
          select: {
            id: true,
            title: true,
          },
        },
        sessions: {
          where: {
            OR: [
              { status: "LIVE" },
              {
                status: "SCHEDULED",
                scheduledAt: {
                  gte: earliestStart,
                },
              },
            ],
          },
          orderBy: {
            scheduledAt: "asc",
          },
          select: {
            id: true,
            title: true,
            scheduledAt: true,
            durationMinutes: true,
            status: true,
          },
        },
      },
    });

    const data = liveClasses
      .map((item) => ({
        ...item,
        sessions: item.sessions.filter((session) => {
          if (session.status === "LIVE") return true;

          const endsAt =
            session.scheduledAt.getTime() +
            session.durationMinutes * 60 * 1000;

          return endsAt >= now;
        }),
      }))
      .filter((item) => item.sessions.length > 0);

    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Student live classes fetch error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load live classes.",
      },
      { status: 500 }
    );
  }
}