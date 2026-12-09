import { NextRequest, NextResponse } from "next/server";
import { HttpError } from "@/shared/utils/api";
import { requireUser } from "@/shared/services/auth";
import {
  extractBunnyDurationSeconds,
  getBunnyConfig,
  getBunnyEmbedUrl,
  getBunnyVideoOptional,
  mapBunnyStatusToVideoStatus,
  type BunnyVideoDetails,
} from "@/shared/services/bunny";

export async function GET(
  request: NextRequest,
  { params }: { params: { videoId: string } },
) {
  try {
    await requireUser(true);
    const { videoId } = params;
    const afterUpload =
      request.nextUrl.searchParams.get("afterUpload") === "1";

    const { libraryId } = getBunnyConfig();
    const bunnyVideo = await getBunnyVideoOptional(videoId);

    if (!bunnyVideo) {
      return NextResponse.json(
        {
          exists: false,
          videoStatus: "UNAVAILABLE",
          durationSeconds: null,
          embedUrl: null,
          error: "Video is unavailable or no longer exists in Bunny Stream.",
        },
        { status: 404 },
      );
    }

    const typedBunnyVideo = bunnyVideo as BunnyVideoDetails;
    const videoStatus = mapBunnyStatusToVideoStatus(
      typedBunnyVideo.status,
      afterUpload ? "PROCESSING" : "NOT_UPLOADED",
      { afterUpload },
    );
    const durationSeconds = extractBunnyDurationSeconds(typedBunnyVideo, null);

    return NextResponse.json({
      exists: true,
      videoStatus,
      durationSeconds,
      embedUrl:
        videoStatus === "READY" ? getBunnyEmbedUrl(libraryId, videoId) : null,
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json(
        { error: error.message, message: error.message },
        { status: error.status },
      );
    }
    console.error("Draft video status check error:", error);
    return NextResponse.json(
      { error: "Unable to check video status." },
      { status: 500 },
    );
  }
}
