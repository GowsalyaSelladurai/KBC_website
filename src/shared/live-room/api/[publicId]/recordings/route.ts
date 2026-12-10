
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/services/prisma";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{
    publicId: string;
  }>;
};

export async function POST(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const { publicId } = await params;

    const libraryId = process.env.BUNNY_LIBRARY_ID;
    const apiKey = process.env.BUNNY_STREAM_API_KEY;

    if (!libraryId || !apiKey) {
      console.error("Bunny Stream environment variables are missing.");

      return NextResponse.json(
        {
          success: false,
          message: "Bunny Stream configuration is missing.",
        },
        { status: 500 }
      );
    }

    const formData = await request.formData();

    const file = formData.get("file");
    const titleValue = formData.get("title");
    const durationValue = formData.get("durationSeconds");

    if (!(file instanceof File)) {
      return NextResponse.json(
        {
          success: false,
          message: "Recording file is missing.",
        },
        { status: 400 }
      );
    }

    if (!file.type.startsWith("video/")) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid recording file type.",
        },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Recording file is empty.",
        },
        { status: 400 }
      );
    }

    const maxFileSize = 2 * 1024 * 1024 * 1024;

    if (file.size > maxFileSize) {
      return NextResponse.json(
        {
          success: false,
          message: "Recording is larger than 2 GB.",
        },
        { status: 413 }
      );
    }

    const session = await prisma.liveSession.findUnique({
      where: { publicId },
      select: {
        id: true,
        title: true,
      },
    });

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          message: "Live session not found.",
        },
        { status: 404 }
      );
    }

    const title =
      typeof titleValue === "string" && titleValue.trim()
        ? titleValue.trim().slice(0, 200)
        : `${session.title} Recording`;

    const parsedDuration = Number(durationValue);

    const durationSeconds =
      Number.isFinite(parsedDuration) && parsedDuration > 0
        ? Math.floor(parsedDuration)
        : null;

    // Step 1: Create a video in Bunny Stream.
    const createResponse = await fetch(
      `https://video.bunnycdn.com/library/${libraryId}/videos`,
      {
        method: "POST",
        headers: {
          AccessKey: apiKey,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          title,
        }),
      }
    );

    if (!createResponse.ok) {
      const errorText = await createResponse.text();

      console.error("Bunny video creation failed:", errorText);

      return NextResponse.json(
        {
          success: false,
          message: "Unable to create video in Bunny Stream.",
        },
        { status: 502 }
      );
    }

    const bunnyVideo = await createResponse.json();
    const bunnyVideoId = bunnyVideo.guid;

    if (!bunnyVideoId) {
      throw new Error("Bunny did not return a video ID.");
    }

    // Step 2: Upload the recording file to Bunny Stream.
    const fileBlob = new Blob([await file.arrayBuffer()], {
      type: file.type || "video/webm",
    });

    const uploadResponse = await fetch(
      `https://video.bunnycdn.com/library/${libraryId}/videos/${bunnyVideoId}`,
      {
        method: "PUT",
        headers: {
          AccessKey: apiKey,
          "Content-Type": file.type || "video/webm",
        },
        body: fileBlob,
      }
    );

    if (!uploadResponse.ok) {
      const errorText = await uploadResponse.text();

      console.error("Bunny video upload failed:", errorText);

      // Try to remove the incomplete Bunny video.
      await fetch(
        `https://video.bunnycdn.com/library/${libraryId}/videos/${bunnyVideoId}`,
        {
          method: "DELETE",
          headers: {
            AccessKey: apiKey,
          },
        }
      ).catch(() => {});

      return NextResponse.json(
        {
          success: false,
          message: "Unable to upload recording to Bunny Stream.",
        },
        { status: 502 }
      );
    }

    // Step 3: Save recording details in PostgreSQL.
    // Bunny still needs time to process/encode the video.
    const recording = await prisma.liveRecording.create({
      data: {
        sessionId: session.id,
        title,
        status: "PROCESSING",
        visibility: "PRIVATE",
        provider: "BUNNY_STREAM",
        bunnyVideoId,
        storageKey: null,
        fileSizeBytes: BigInt(file.size),
        durationSeconds,
        mimeType: file.type || "video/webm",
      },
      select: {
        id: true,
        title: true,
        status: true,
        visibility: true,
        provider: true,
        bunnyVideoId: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Recording uploaded to Bunny Stream. Video processing has started.",
      recording,
    });
  } catch (error) {
    console.error("Bunny recording upload error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to upload recording.",
      },
      { status: 500 }
    );
  }
}
