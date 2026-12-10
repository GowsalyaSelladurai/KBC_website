import { NextRequest, NextResponse } from "next/server";
import {
  parsePositiveIntId,
  verifyCourseLearningAccess,
} from "@/shared/services/learning/accessBoundary";
import {
  getLessonPlaybackForStudent,
  LearningRuleError,
} from "@/shared/services/learning/progression";
import { createInitialWatchSession } from "@/shared/services/learning/watchVerification";
import { getCaptureBlockedPayload } from "@/shared/services/learning/captureModeration";

export const dynamic = "force-dynamic";

export async function GET(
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

    const access = await verifyCourseLearningAccess({
      courseId: params.id,
    });

    if (access.allowed === false) {
      return NextResponse.json(
        { error: access.error, reason: access.reason },
        { status: access.status },
      );
    }

    const captureBlock = await getCaptureBlockedPayload({
      userId: access.userId,
      courseId: access.numericCourseId,
    });
    if (captureBlock) {
      return NextResponse.json(captureBlock, { status: 403 });
    }

    const result = await getLessonPlaybackForStudent({
      userId: access.userId,
      courseId: access.numericCourseId,
      lessonId: lessonCheck.value,
      enrollmentExpiresAt: access.enrollmentExpiresAt,
    });

    const requestedSessionId = request.nextUrl.searchParams.get("sid");

    const watchVerification = await createInitialWatchSession({
      userId: access.userId,
      courseId: access.numericCourseId,
      lessonId: lessonCheck.value,
      durationSeconds: result.lesson.durationSeconds,
      requestedSessionId,
    });

    return NextResponse.json({
      ...result,
      watchVerification,
      accessMode: access.mode,
    });
  } catch (err) {
    if (err instanceof LearningRuleError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Failed to authorize lesson playback:", err);
    return NextResponse.json(
      { error: "Unable to load lesson playback." },
      { status: 500 },
    );
  }
}