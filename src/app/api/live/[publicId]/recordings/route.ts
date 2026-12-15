import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/services/prisma";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{
    publicId: string;
  }>;
};

const MAX_FILE_SIZE = 2 * 1024 * 1024 * 1024;

export async function POST(
  request: NextRequest,
  { params }: RouteContext
) {
  let bunnyVideoId: string | null = null;

  try {
    const { publicId } = await params;

    if (!publicId) {
      return NextResponse.json(
        {
          success: false,
          message: "Session ID is missing.",
        },
        { status: 400 }
      );
    }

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

    // Step 1: Find the exact meeting occurrence.
    // The URL parameter here must be LiveSession.publicId,
    // not LiveClassSeries.publicId.
    const session = await prisma.liveSession.findUnique({
      where: {
        publicId,
      },
      select: {
        id: true,
        publicId: true,
        title: true,
        status: true,
        seriesId: true,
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

    // Step 2: Read uploaded recording.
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

    const allowedTypes = [
      "video/webm",
      "video/mp4",
      "video/x-matroska",
      "application/octet-stream",
    ];

    if (
      !allowedTypes.includes(file.type) &&
      !file.name.toLowerCase().endsWith(".webm") &&
      !file.name.toLowerCase().endsWith(".mp4")
    ) {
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

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        {
          success: false,
          message: "Recording is larger than 2 GB.",
        },
        { status: 413 }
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

    // Step 3: Create video in Bunny Stream.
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

      console.error(
        "Bunny video creation failed:",
        errorText
      );

      return NextResponse.json(
        {
          success: false,
          message: "Unable to create video in Bunny Stream.",
        },
        { status: 502 }
      );
    }

    const bunnyVideo = await createResponse.json();

    bunnyVideoId = bunnyVideo.guid;

    if (!bunnyVideoId || typeof bunnyVideoId !== "string") {
      throw new Error("Bunny did not return a valid video ID.");
    }

    // Step 4: Upload recording to Bunny.
    const fileBuffer = await file.arrayBuffer();

    const uploadResponse = await fetch(
      `https://video.bunnycdn.com/library/${libraryId}/videos/${bunnyVideoId}`,
      {
        method: "PUT",
        headers: {
          AccessKey: apiKey,
          "Content-Type": file.type || "video/webm",
        },
        body: fileBuffer,
      }
    );

    if (!uploadResponse.ok) {
      const errorText = await uploadResponse.text();

      console.error(
        "Bunny video upload failed:",
        errorText
      );

      // Remove incomplete Bunny video.
      await fetch(
        `https://video.bunnycdn.com/library/${libraryId}/videos/${bunnyVideoId}`,
        {
          method: "DELETE",
          headers: {
            AccessKey: apiKey,
          },
        }
      ).catch((deleteError) => {
        console.error(
          "Bunny incomplete video cleanup failed:",
          deleteError
        );
      });

      bunnyVideoId = null;

      return NextResponse.json(
        {
          success: false,
          message: "Unable to upload recording to Bunny Stream.",
        },
        { status: 502 }
      );
    }

    // Step 5: Save recording metadata in PostgreSQL.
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
        fileSizeBytes: true,
        durationSeconds: true,
        mimeType: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      message:
        "Recording uploaded successfully. Bunny video processing has started.",
      recording: {
        ...recording,
        fileSizeBytes: recording.fileSizeBytes.toString(),
      },
    });
  } catch (error) {
    console.error("Bunny recording upload error:", error);

    // Clean up Bunny video if database saving failed.
    if (bunnyVideoId) {
      const libraryId = process.env.BUNNY_LIBRARY_ID;
      const apiKey = process.env.BUNNY_STREAM_API_KEY;

      if (libraryId && apiKey) {
        await fetch(
          `https://video.bunnycdn.com/library/${libraryId}/videos/${bunnyVideoId}`,
          {
            method: "DELETE",
            headers: {
              AccessKey: apiKey,
            },
          }
        ).catch((deleteError) => {
          console.error(
            "Bunny video cleanup failed:",
            deleteError
          );
        });
      }
    }

    return NextResponse.json(
      {
        success: false,
        message: "Unable to upload recording.",
      },
      { status: 500 }
    );
  }
}
