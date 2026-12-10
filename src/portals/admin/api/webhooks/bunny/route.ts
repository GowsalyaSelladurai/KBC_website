import { NextRequest, NextResponse } from "next/server";
import { getBunnyConfig, syncLessonWithBunny } from "@/shared/services/bunny";
import { verifyBunnyWebhookAuth } from "@/portals/admin/services/bunnyWebhookAuth";
import { prisma } from "@/shared/services/prisma";

export const dynamic = "force-dynamic";

function extractWebhookSecret(request: NextRequest): string {
  const querySecret =
    request.nextUrl.searchParams.get("secret") ??
    request.nextUrl.searchParams.get("token") ??
    "";
  if (querySecret.trim()) {
    return querySecret.trim();
  }

  const headerSecret = request.headers.get("x-bunny-webhook-secret") ?? "";
  if (headerSecret.trim()) {
    return headerSecret.trim();
  }

  const authHeader = request.headers.get("authorization") ?? "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }

  return "";
}

export async function POST(request: NextRequest) {
  try {
    const { libraryId } = getBunnyConfig();
    const authResult = verifyBunnyWebhookAuth({
      nodeEnv: process.env.NODE_ENV,
      configuredSecret: process.env.BUNNY_WEBHOOK_SECRET ?? "",
      providedSecret: extractWebhookSecret(request),
    });

    if (authResult.ok === false) {
      return NextResponse.json(
        { error: authResult.error },
        { status: authResult.status },
      );
    }

    let payload: Record<string, unknown>;
    try {
      const parsed = await request.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return NextResponse.json(
          { error: "Invalid webhook payload" },
          { status: 400 },
        );
      }
      payload = parsed as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload" },
        { status: 400 },
      );
    }

    const rawLibraryId =
      payload.VideoLibraryId ?? payload.videoLibraryId ?? null;
    if (
      rawLibraryId === null ||
      rawLibraryId === undefined ||
      String(rawLibraryId).trim() !== String(libraryId).trim()
    ) {
      return NextResponse.json(
        { error: "Library ID mismatch" },
        { status: 403 },
      );
    }

    const rawVideoGuid = payload.VideoGuid ?? payload.videoGuid ?? "";
    const videoGuid =
      typeof rawVideoGuid === "string" ? rawVideoGuid.trim() : "";
    if (!videoGuid) {
      return NextResponse.json(
        { error: "Missing VideoGuid" },
        { status: 400 },
      );
    }

    // Only match lessons where this VideoGuid is the committed active bunnyVideoId.
    // Uncommitted pendingVideoId or old replaced video IDs are intentionally ignored.
    const matchingLessons = await prisma.lesson.findMany({
      where: {
        bunnyVideoId: videoGuid,
      },
      select: {
        id: true,
        bunnyVideoId: true,
        videoStatus: true,
        durationSeconds: true,
      },
    });

    if (matchingLessons.length === 0) {
      return NextResponse.json({
        ok: true,
        ignored: true,
        reason: "No active lesson matches VideoGuid",
      });
    }

    const results = await Promise.all(
      matchingLessons.map((lesson) =>
        syncLessonWithBunny(lesson, { force: true }),
      ),
    );

    if (results.some((r) => r.syncFailed)) {
      return NextResponse.json(
        { error: "Temporary failure verifying video status with Bunny Stream" },
        { status: 502 },
      );
    }

    return NextResponse.json({
      ok: true,
      videoGuid,
      updatedLessons: results.map((r) => ({
        lessonId: r.lessonId,
        videoStatus: r.videoStatus,
        durationSeconds: r.durationSeconds,
        updated: r.updated,
      })),
    });
  } catch (error) {
    console.error("Bunny webhook processing error:", error);
    return NextResponse.json(
      { error: "Failed to process Bunny webhook" },
      { status: 500 },
    );
  }
}
