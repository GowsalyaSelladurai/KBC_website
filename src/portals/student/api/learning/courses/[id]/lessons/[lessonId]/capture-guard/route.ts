import { NextRequest, NextResponse } from "next/server";
import {
  parsePositiveIntId,
  verifyCourseLearningAccess,
} from "@/shared/services/learning/accessBoundary";
import {
  acknowledgeCaptureWarning,
  getStudentCaptureModerationState,
  isLessonVideoReady,
  reportStudentCaptureAttempt,
  verifyLessonBelongsToCourse,
} from "@/shared/services/learning/captureModeration";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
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

    const belongs = await verifyLessonBelongsToCourse(
      access.numericCourseId,
      lessonCheck.value,
    );
    if (!belongs) {
      return NextResponse.json(
        { error: "Lesson not found in this course." },
        { status: 404 },
      );
    }

    const state = await getStudentCaptureModerationState({
      userId: access.userId,
      courseId: access.numericCourseId,
    });

    return NextResponse.json({ success: true, ...state });
  } catch (err) {
    console.error("Failed to fetch capture moderation state:", err);
    return NextResponse.json(
      { error: "Unable to load moderation status." },
      { status: 500 },
    );
  }
}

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

    const access = await verifyCourseLearningAccess({
      courseId: params.id,
    });

    if (access.allowed === false) {
      return NextResponse.json(
        { error: access.error, reason: access.reason },
        { status: access.status },
      );
    }

    const belongs = await verifyLessonBelongsToCourse(
      access.numericCourseId,
      lessonCheck.value,
    );
    if (!belongs) {
      return NextResponse.json(
        { error: "Lesson not found in this course." },
        { status: 404 },
      );
    }

    let body: { reason?: unknown; action?: unknown } = {};
    try {
      const parsed = await request.json();
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        body = parsed as { reason?: unknown; action?: unknown };
      }
    } catch {
      body = {};
    }

    // Student confirms they stopped recording (server enforces the quiet period).
    if (body.action === "acknowledge") {
      const result = await acknowledgeCaptureWarning({
        userId: access.userId,
        courseId: access.numericCourseId,
      });
      if (result.ok === false) {
        return NextResponse.json(
          {
            success: false,
            error:
              result.reason === "RESTRICTED"
                ? "Access to this course is restricted. Please contact the administrator."
                : "Screen capture activity was detected moments ago. Wait a few seconds after stopping, then try again.",
            reason: result.reason,
            retryAfterMs: result.retryAfterMs ?? null,
            ...result.state,
          },
          { status: result.reason === "RESTRICTED" ? 403 : 409 },
        );
      }
      return NextResponse.json({ success: true, ...result.state });
    }

    // Only report against lessons whose video is actually playable.
    if (!(await isLessonVideoReady(lessonCheck.value))) {
      return NextResponse.json(
        { error: "Lesson video is not ready for playback." },
        { status: 409 },
      );
    }

    const state = await reportStudentCaptureAttempt({
      userId: access.userId,
      courseId: access.numericCourseId,
      lessonId: lessonCheck.value,
      reason: body.reason,
    });

    return NextResponse.json({
      success: true,
      ...state,
      action: state.status,
    });
  } catch (err) {
    console.error("Failed to report capture attempt:", err);
    return NextResponse.json(
      { error: "Unable to record capture attempt." },
      { status: 500 },
    );
  }
}