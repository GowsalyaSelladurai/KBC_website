import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

// Longest class duration allowed when scheduling (minutes).
const MAX_DURATION_MINUTES = 600;

export async function GET() {
  try {
    const now = Date.now();

    // Prisma cannot compute scheduledAt + durationMinutes, so fetch sessions
    // that started recently enough to still be running, then filter by exact
    // end time below.
    const earliestStart = new Date(now - MAX_DURATION_MINUTES * 60 * 1000);

    const liveClasses = await prisma.liveClassSeries.findMany({
      where: {
        isActive: true,
        courseId: {
          not: null,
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
        publicId: true, // Permanent series URL ID -> /live/[publicId]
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
              // Admin has started the class and it has not ended yet.
              { status: "LIVE" },

              // Upcoming sessions, plus sessions whose start time has passed
              // but may still be within their duration.
              {
                status: "SCHEDULED",
                scheduledAt: { gte: earliestStart },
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
          // A LIVE session stays visible until the admin ends the class.
          if (session.status === "LIVE") return true;

          // SCHEDULED: keep until start time + duration has passed.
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