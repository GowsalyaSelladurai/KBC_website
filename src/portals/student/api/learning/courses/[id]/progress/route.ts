import { NextRequest, NextResponse } from "next/server";
import { verifyCourseLearningAccess } from "@/shared/services/learning/accessBoundary";
import { PRIVATE_NO_STORE_HEADERS } from "@/shared/utils/csrf";
import {
  getCourseProgression,
  LearningRuleError,
} from "@/shared/services/learning/progression";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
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

    return NextResponse.json(
      {
        ...progression,
        accessMode: access.mode,
      },
      { headers: PRIVATE_NO_STORE_HEADERS },
    );
  } catch (err) {
    if (err instanceof LearningRuleError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Failed to fetch course progression:", err);
    return NextResponse.json(
      { error: "Unable to load course progression." },
      { status: 500 },
    );
  }
}
