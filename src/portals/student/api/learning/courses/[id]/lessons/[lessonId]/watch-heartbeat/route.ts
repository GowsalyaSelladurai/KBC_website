import { NextRequest, NextResponse } from "next/server";
import {
  parsePositiveIntId,
  verifyCourseLearningAccess,
} from "@/shared/services/learning/accessBoundary";
import { getCaptureBlockedPayload } from "@/shared/services/learning/captureModeration";
import { LearningRuleError } from "@/shared/services/learning/progression";
import {
  processWatchHeartbeat,
  WatchVerificationError,
} from "@/shared/services/learning/watchVerification";
import { prisma } from "@/shared/services/prisma";
import { checkRateLimit, rateLimitHeaders } from "@/shared/services/rateLimit";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string; lessonId: string } },
) {
  try {
    const lessonCheck = parsePositiveIntId(params.lessonId, "lessonId");
    if (lessonCheck.valid === false) {
      return NextResponse.json(
        { error: lessonCheck.error },
        { status: lessonCheck.status },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Request body must be a JSON object." },
        { status: 400 },
      );
    }

    const { watchToken, isPlaying, isSeeking } = body as {
      watchToken?: unknown;
      isPlaying?: unknown;
      isSeeking?: unknown;
    };

    if (typeof isPlaying !== "boolean" || typeof isSeeking !== "boolean") {
      return NextResponse.json(
        { error: "isPlaying and isSeeking boolean flags are required." },
        { status: 400 },
      );
    }

    const access = await verifyCourseLearningAccess({
      courseId: params.id,
    });

    if (access.allowed === false) {
      return NextResponse.json(
        { error: access.error },
        { status: access.status },
      );
    }

    const lessonLimit = checkRateLimit(
      `hb:${access.userId}:${access.numericCourseId}:${lessonCheck.value}`,
      40,
      60 * 1000,
    );
    if (!lessonLimit.allowed) {
      return NextResponse.json(
        { error: "Too many watch heartbeat requests. Please wait briefly." },
        { status: 429, headers: rateLimitHeaders(lessonLimit.retryAfterSeconds) },
      );
    }

    const userLimit = checkRateLimit(`hb-user:${access.userId}`, 120, 60 * 1000);
    if (!userLimit.allowed) {
      return NextResponse.json(
        { error: "Too many watch heartbeat requests. Please wait briefly." },
        { status: 429, headers: rateLimitHeaders(userLimit.retryAfterSeconds) },
      );
    }

    const captureBlock = await getCaptureBlockedPayload({
      userId: access.userId,
      courseId: access.numericCourseId,
    });
    if (captureBlock) {
      return NextResponse.json(captureBlock, { status: 403 });
    }

    const lesson = await prisma.lesson.findFirst({
        where: {
          id: lessonCheck.value,
          OR: [
            { courseId: access.numericCourseId },
            { module: { courseId: access.numericCourseId } },
          ],
        },
        select: {
          id: true,
          videoStatus: true,
          bunnyVideoId: true,
        },
      });

    if (!lesson) {
      return NextResponse.json(
        { error: "Lesson not found in this published course." },
        { status: 404 },
      );
    }

    if (
      lesson.videoStatus !== "READY" ||
      typeof lesson.bunnyVideoId !== "string" ||
      lesson.bunnyVideoId.trim().length === 0
    ) {
      return NextResponse.json(
        { error: "Lesson video is not ready for playback." },
        { status: 409 },
      );
    }

    const result = await processWatchHeartbeat({
      token: watchToken,
      userId: access.userId,
      courseId: access.numericCourseId,
      lessonId: lessonCheck.value,
      isPlaying,
      isSeeking,
    });

    return NextResponse.json({
      ...result,
      accessMode: access.mode,
    });
  } catch (err) {
    if (err instanceof WatchVerificationError) {
      return NextResponse.json(
        { error: err.message, ...(err.code ? { code: err.code } : {}) },
        { status: err.status },
      );
    }
    if (err instanceof LearningRuleError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Failed to process watch heartbeat:", err);
    return NextResponse.json(
      { error: "Unable to verify watch progress." },
      { status: 500 },
    );
  }
}