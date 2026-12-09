import { NextRequest, NextResponse } from "next/server";
import {
  parsePositiveIntId,
  verifyCourseLearningAccess,
} from "@/shared/services/learning/accessBoundary";
import {
  getCourseProgression,
  LearningRuleError,
} from "@/shared/services/learning/progression";
import {
  processWatchHeartbeat,
  WatchVerificationError,
} from "@/shared/services/learning/watchVerification";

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

    const progression = await getCourseProgression({
      userId: access.userId,
      courseId: access.numericCourseId,
    });

    const lesson = progression.modules
      .flatMap((m) => m.lessons)
      .find((l) => l.id === String(lessonCheck.value));

    if (!lesson) {
      return NextResponse.json(
        { error: "Lesson not found in this published course." },
        { status: 404 },
      );
    }

    if (!lesson.isEligible) {
      return NextResponse.json(
        { error: "Lesson video is not ready for playback." },
        { status: 409 },
      );
    }

    if (!lesson.isUnlocked) {
      return NextResponse.json(
        { error: "This lesson is locked. Complete preceding lessons first." },
        { status: 403 },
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
    if (err instanceof WatchVerificationError || err instanceof LearningRuleError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Failed to process watch heartbeat:", err);
    return NextResponse.json(
      { error: "Unable to verify watch progress." },
      { status: 500 },
    );
  }
}
