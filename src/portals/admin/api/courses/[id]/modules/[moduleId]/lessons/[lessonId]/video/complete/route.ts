import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/services/prisma";
import { HttpError } from "@/shared/utils/api";
import { requireUser } from "@/shared/services/auth";
import { parsePositiveIntId } from "@/portals/admin/services/courses/validation";
import {
  deleteBunnyVideo,
  extractBunnyDurationSeconds,
  getBunnyVideo,
} from "@/shared/services/bunny";

type Params = {
  id: string;
  moduleId: string;
  lessonId: string;
};

export async function POST(
  request: NextRequest,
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

    let body: { videoId?: string } = {};
    try {
      body = await request.json();
    } catch {
      // Body is optional
    }

    const lesson = await prisma.lesson.findFirst({
      where: {
        id: lessonId,
        moduleId,
        module: {
          courseId,
        },
      },
    });

    if (!lesson) {
      return NextResponse.json(
        { error: "Lesson not found" },
        { status: 404 },
      );
    }

    // CASE 1: REPLACEMENT WORKFLOW COMPLETION
    // If a pending replacement video exists and matches the completed video
    if (
      lesson.pendingVideoId &&
      (!body.videoId || body.videoId === lesson.pendingVideoId)
    ) {
      const pendingVideoId = lesson.pendingVideoId;
      const oldVideoId = lesson.bunnyVideoId;

      // 1. Verify the replacement video against Bunny before committing
      let replacementBunnyVideo;
      try {
        replacementBunnyVideo = await getBunnyVideo(pendingVideoId);
      } catch (err) {
        console.error("Failed to verify replacement video on Bunny CDN:", err);
        return NextResponse.json(
          { error: "Replacement video could not be verified on Bunny CDN" },
          { status: 400 },
        );
      }

      if (!replacementBunnyVideo || !replacementBunnyVideo.guid) {
        return NextResponse.json(
          { error: "Replacement video not found on Bunny CDN" },
          { status: 400 },
        );
      }

      // 2. Only after verification, safely commit the replacement in the database
      const durationSeconds =
        typeof replacementBunnyVideo.length === "number" &&
        replacementBunnyVideo.length > 0
          ? Math.round(replacementBunnyVideo.length)
          : null;

      const updatedLesson = await prisma.lesson.update({
        where: { id: lessonId },
        data: {
          bunnyVideoId: pendingVideoId,
          pendingVideoId: null,
          videoStatus: "PROCESSING",
          durationSeconds: durationSeconds ?? lesson.durationSeconds,
        },
      });

      // 3. Delete the previous Bunny video ONLY after the replacement has been safely committed.
      // If deleting the old Bunny video fails, do not invalidate the newly committed replacement.
      if (oldVideoId && oldVideoId !== pendingVideoId) {
        deleteBunnyVideo(oldVideoId).catch((err) => {
          console.error(
            `Safe cleanup notice: Failed to delete previous Bunny video ${oldVideoId} after replacement:`,
            err,
          );
        });
      }

      return NextResponse.json({
        message: "Replacement video committed successfully. Processing started.",
        lesson: updatedLesson,
      });
    }

    // CASE 2: NORMAL INITIAL UPLOAD COMPLETION
    if (!lesson.bunnyVideoId) {
      return NextResponse.json(
        { error: "Bunny video ID is missing" },
        { status: 400 },
      );
    }

    // Verify initial video against Bunny
    let initialBunnyVideo;
    try {
      initialBunnyVideo = await getBunnyVideo(lesson.bunnyVideoId);
    } catch (err) {
      console.error("Failed to verify initial video on Bunny CDN:", err);
      return NextResponse.json(
        { error: "Video could not be verified on Bunny CDN" },
        { status: 400 },
      );
    }

    const durationSeconds = extractBunnyDurationSeconds(
      initialBunnyVideo,
      lesson.durationSeconds,
    );

    const updatedLesson = await prisma.lesson.update({
      where: { id: lessonId },
      data: {
        videoStatus: "PROCESSING",
        durationSeconds,
      },
    });

    return NextResponse.json({
      message: "Video upload completed. Processing started.",
      lesson: updatedLesson,
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json(
        { error: error.message, message: error.message },
        { status: error.status },
      );
    }
    console.error("Video upload completion error:", error);

    return NextResponse.json(
      { error: "Failed to update video status" },
      { status: 500 },
    );
  }
}
