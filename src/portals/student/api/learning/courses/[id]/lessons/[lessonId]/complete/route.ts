import { NextRequest, NextResponse } from "next/server";
import {
  parsePositiveIntId,
  verifyCourseLearningAccess,
} from "@/shared/services/learning/accessBoundary";
import { getCaptureBlockedPayload } from "@/shared/services/learning/captureModeration";
import {
  completeLessonForStudent,
  getCourseProgression,
  LearningRuleError,
} from "@/shared/services/learning/progression";
import {
  assertWatchCompletionEligible,
  WatchVerificationError,
} from "@/shared/services/learning/watchVerification";

import { issueCertificateIfEligible } from "@/portals/student/services/certificates/issueCertificate";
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

    const access = await verifyCourseLearningAccess({
      courseId: params.id,
    });

    if (access.allowed === false) {
      return NextResponse.json(
        { error: access.error },
        { status: access.status },
      );
    }

    const completeLimit = checkRateLimit(
      `lesson-complete:${access.userId}`,
      20,
      5 * 60 * 1000,
    );
    if (!completeLimit.allowed) {
      return NextResponse.json(
        { error: "Too many completion requests. Please try again shortly." },
        {
          status: 429,
          headers: rateLimitHeaders(completeLimit.retryAfterSeconds),
        },
      );
    }

    const captureBlock = await getCaptureBlockedPayload({
      userId: access.userId,
      courseId: access.numericCourseId,
    });
    if (captureBlock) {
      return NextResponse.json(captureBlock, { status: 403 });
    }

    const progression = await getCourseProgression({
      userId: access.userId,
      courseId: access.numericCourseId,
    });

    const targetLesson = progression.modules
      .flatMap((m) => m.lessons)
      .find((l) => l.id === String(lessonCheck.value));

    if (!targetLesson) {
      return NextResponse.json(
        { error: "Lesson not found in this published course." },
        { status: 404 },
      );
    }

    if (!targetLesson.isEligible) {
      return NextResponse.json(
        { error: "Lesson video is not ready for learning." },
        { status: 409 },
      );
    }

    if (!targetLesson.isUnlocked) {
      return NextResponse.json(
        {
          error:
            "Previous lesson must be completed before completing this lesson.",
        },
        { status: 403 },
      );
    }

    if (!targetLesson.isCompleted) {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return NextResponse.json(
          {
            error:
              "Watch verification token is required to complete this lesson.",
          },
          { status: 400 },
        );
      }

      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return NextResponse.json(
          { error: "Request body must be a JSON object." },
          { status: 400 },
        );
      }

      const { watchToken } = body as { watchToken?: unknown };
      await assertWatchCompletionEligible({
        token: watchToken,
        userId: access.userId,
        courseId: access.numericCourseId,
        lessonId: lessonCheck.value,
      });
    }

    const result = await completeLessonForStudent({
      userId: access.userId,
      courseId: access.numericCourseId,
      lessonId: lessonCheck.value,
    });

    let certificate = null;

    if (
      result.summary.totalEligibleLessons > 0 &&
      result.summary.completedLessons === result.summary.totalEligibleLessons
    ) {
      try {
        const issuance = await issueCertificateIfEligible({
          userId: access.userId,
          courseId: access.numericCourseId,
        });

        if (issuance.eligible && issuance.certificate) {
          certificate = {
            certificateNumber: issuance.certificate.certificateNumber,
            issuedAt: issuance.certificate.issuedAt,
          };
        }
      } catch (certificateError) {
        console.error("Certificate issuance failed:", certificateError);
      }
    }
    return NextResponse.json({
      ...result,
      accessMode: access.mode,
      certificate,
    });
  } catch (err) {
    if (
      err instanceof WatchVerificationError ||
      err instanceof LearningRuleError
    ) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Failed to complete lesson:", err);
    return NextResponse.json(
      { error: "Unable to complete lesson." },
      { status: 500 },
    );
  }
}