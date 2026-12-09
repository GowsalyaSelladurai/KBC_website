import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/services/prisma";
import { HttpError } from "@/shared/utils/api";
import { requireUser } from "@/shared/services/auth";
import { parsePositiveIntId } from "@/portals/admin/services/courses/validation";
import {
  getBunnyConfig,
  getBunnyEmbedUrl,
  syncLessonWithBunny,
} from "@/shared/services/bunny";

type Params = {
  id: string;
  moduleId: string;
  lessonId: string;
};

export async function GET(
  _request: NextRequest,
  { params }: { params: Params },
) {
  try {
    await requireUser(true);
    const courseId = parsePositiveIntId(params.id);
    const moduleId = parsePositiveIntId(params.moduleId);
    const lessonId = parsePositiveIntId(params.lessonId);
    if (courseId === null || moduleId === null || lessonId === null) {
      return NextResponse.json(
        { error: "Invalid course, module, or lesson ID" },
        { status: 400 },
      );
    }

    const lesson = await prisma.lesson.findFirst({
      where: {
        id: lessonId,
        moduleId,
        module: {
          courseId,
        },
      },
      select: {
        id: true,
        bunnyVideoId: true,
        videoStatus: true,
        durationSeconds: true,
      },
    });

    if (!lesson) {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }

    if (!lesson.bunnyVideoId) {
      return NextResponse.json(
        { error: "Bunny video ID is missing" },
        { status: 400 },
      );
    }

    let libraryId: string;
    try {
      libraryId = getBunnyConfig().libraryId;
    } catch {
      return NextResponse.json(
        { error: "Bunny configuration is missing" },
        { status: 500 },
      );
    }

    const syncResult = await syncLessonWithBunny(lesson, { force: true });

    if (syncResult.syncFailed) {
      return NextResponse.json(
        { error: "Failed to fetch video status from Bunny" },
        { status: 502 },
      );
    }

    if (!syncResult.existsOnBunny) {
      return NextResponse.json(
        {
          exists: false,
          videoStatus: "UNAVAILABLE",
          error: "Video is unavailable or no longer exists in Bunny Stream.",
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      videoStatus: syncResult.videoStatus,
      bunnyStatus: syncResult.bunnyStatus,
      durationSeconds: syncResult.durationSeconds,
      embedUrl:
        syncResult.videoStatus === "READY"
          ? getBunnyEmbedUrl(libraryId, lesson.bunnyVideoId)
          : null,
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json(
        { error: error.message, message: error.message },
        { status: error.status },
      );
    }
    console.error("Video status check error:", error);

    return NextResponse.json(
      { error: "Failed to check video status" },
      { status: 500 },
    );
  }
}

