import { NextResponse } from "next/server";
import { getAuthorizedBunnyPlayback } from "@/shared/services/bunny";
import { parsePositiveIntId } from "@/shared/services/learning/accessBoundary";
import { prisma } from "@/shared/services/prisma";
import {
  checkRateLimit,
  getClientIp,
  rateLimitHeaders,
} from "@/shared/services/rateLimit";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: { id: string; lessonId: string } },
) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`lesson-preview:${ip}`, 60, 5 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many preview requests. Please try again shortly." },
      { status: 429, headers: rateLimitHeaders(limit.retryAfterSeconds) },
    );
  }
  const courseCheck = parsePositiveIntId(params.id, "courseId");
  if (courseCheck.valid === false) {
    return NextResponse.json(
      { error: courseCheck.error },
      { status: courseCheck.status },
    );
  }

  const lessonCheck = parsePositiveIntId(params.lessonId, "lessonId");
  if (lessonCheck.valid === false) {
    return NextResponse.json(
      { error: lessonCheck.error },
      { status: lessonCheck.status },
    );
  }

  try {
    const lesson = await prisma.lesson.findFirst({
      where: {
        id: lessonCheck.value,
        module: {
          courseId: courseCheck.value,
          course: {
            status: "PUBLISHED",
            active: true,
          },
        },
      },
      select: {
        id: true,
        title: true,
        isPreview: true,
        videoStatus: true,
        bunnyVideoId: true,
      },
    });

    if (!lesson) {
      return NextResponse.json(
        { error: "Lesson not found" },
        { status: 404 },
      );
    }

    if (!lesson.isPreview) {
      return NextResponse.json(
        { error: "Preview is not available for this lesson" },
        { status: 403 },
      );
    }

    const bunnyVideoId = lesson.bunnyVideoId?.trim();
    if (lesson.videoStatus !== "READY" || !bunnyVideoId) {
      return NextResponse.json(
        { error: "Preview video is not ready" },
        { status: 409 },
      );
    }

    const playback = getAuthorizedBunnyPlayback(bunnyVideoId, {
      ttlSeconds: 900,
    });

    return NextResponse.json({
      lessonId: lesson.id,
      title: lesson.title,
      embedUrl: playback.embedUrl,
      tokenProtected: playback.tokenProtected,
      expiresAt: playback.expiresAt,
    });
  } catch (err) {
    console.error("Failed to load lesson preview:", err);
    return NextResponse.json(
      { error: "Unable to load preview video" },
      { status: 500 },
    );
  }
}