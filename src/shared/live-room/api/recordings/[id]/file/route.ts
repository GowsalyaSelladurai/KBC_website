
import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { prisma } from "@/shared/services/prisma";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const { id } = await params;
    const recordingId = Number(id);

    if (!Number.isInteger(recordingId) || recordingId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid recording ID." },
        { status: 400 }
      );
    }

    const recording = await prisma.liveRecording.findUnique({
      where: { id: recordingId },
      select: {
        storageKey: true,
        mimeType: true,
        title: true,
        status: true,
      },
    });

    if (
      !recording ||
      !recording.storageKey ||
      recording.status !== "READY"
    ) {
      return NextResponse.json(
        { success: false, message: "Recording file not found." },
        { status: 404 }
      );
    }

    const filePath = path.join(
      process.cwd(),
      "storage",
      "recordings",
      recording.storageKey
    );

    const fileBuffer = await readFile(filePath);

    const fileName = `${recording.title.replace(/[^a-zA-Z0-9-_ ]/g, "").trim() || "recording"}.webm`;

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": recording.mimeType || "video/webm",
        "Content-Length": String(fileBuffer.length),
        "Content-Disposition": `inline; filename="${fileName}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Recording file error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to load recording file." },
      { status: 404 }
    );
  }
}
