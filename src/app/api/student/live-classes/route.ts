
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET() {
  try {
    const liveClasses = await prisma.liveClassSeries.findMany({
      where: {
        isActive: true,
        courseId: { not: null },
        course: {
          is: {
            isActive: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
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
              { status: "SCHEDULED", scheduledAt: { gte: new Date() } },
              { status: "LIVE" },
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

    return NextResponse.json({
      success: true,
      data: liveClasses.filter((item) => item.sessions.length > 0),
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
