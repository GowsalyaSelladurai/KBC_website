
import { NextRequest, NextResponse } from "next/server";
import {
  AccessToken,
  RoomServiceClient,
} from "livekit-server-sdk";
import { randomUUID } from "crypto";
import { prisma } from "@/shared/services/prisma";
import { getUser } from "@/shared/services/auth";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{
    publicId: string;
  }>;
};

const SESSION_SELECT = {
  id: true,
  publicId: true,
  title: true,
  roomName: true,
  status: true,
  scheduledAt: true,
} as const;

const GRACE_PERIOD_MS = 6 * 60 * 60 * 1000;
const EARLY_START_MS = 5 * 60 * 1000;

export async function POST(
  request: NextRequest,
  { params }: RouteContext
) {
  try {
    const { publicId } = await params;
    const body = await request.json();

    // --------------------------------------
    // SERVER-SIDE AUTHENTICATION
    // --------------------------------------

    const user = await getUser();

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "Please log in again.",
        },
        { status: 401 }
      );
    }

    // Never trust isAdmin from frontend.
    // Verify the role using the authenticated user.
    const isAdmin = user.role === "admin";

    const action = body.action || "join";

    const participantName = isAdmin
      ? "KBC Admin"
      : typeof user.name === "string"
        ? user.name.trim()
        : "Student";

    // --------------------------------------
    // VALIDATE REQUEST
    // --------------------------------------

    if (action !== "join" && action !== "end") {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid action.",
        },
        { status: 400 }
      );
    }

    if (
      action === "join" &&
      (!participantName || participantName.length > 60)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Enter a valid participant name.",
        },
        { status: 400 }
      );
    }

    // --------------------------------------
    // LIVEKIT CONFIGURATION
    // --------------------------------------

    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;

    const livekitUrl =
      process.env.LIVEKIT_URL ||
      process.env.NEXT_PUBLIC_LIVEKIT_URL;

    if (!apiKey || !apiSecret || !livekitUrl) {
      console.error("Missing LiveKit configuration.");

      return NextResponse.json(
        {
          success: false,
          message:
            "LiveKit configuration is missing. Check LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET.",
        },
        { status: 500 }
      );
    }

    // --------------------------------------
    // FIND CLASS SERIES
    // publicId = permanent shared URL ID
    // --------------------------------------

    const series = await prisma.liveClassSeries.findUnique({
      where: {
        publicId,
      },
      select: {
        id: true,
        publicId: true,
        title: true,
        isActive: true,
      },
    });

    if (!series) {
      return NextResponse.json(
        {
          success: false,
          message: "Live class not found.",
        },
        { status: 404 }
      );
    }

    if (!series.isActive) {
      return NextResponse.json(
        {
          success: false,
          message: "This live class is inactive.",
        },
        { status: 403 }
      );
    }

    // --------------------------------------
    // SESSION TIME CONFIGURATION
    // --------------------------------------

    const now = new Date();

    const graceTime = new Date(
      now.getTime() - GRACE_PERIOD_MS
    );

    // --------------------------------------
    // FIND CURRENT OR NEXT SESSION
    // --------------------------------------

    async function findCurrentSession() {
      // Always prioritize an already running session.
      const liveSession = await prisma.liveSession.findFirst({
        where: {
          seriesId: series.id,
          status: "LIVE",
        },
        orderBy: {
          scheduledAt: "asc",
        },
        select: SESSION_SELECT,
      });

      if (liveSession) {
        return liveSession;
      }

      // Otherwise find the nearest scheduled occurrence.
      return prisma.liveSession.findFirst({
        where: {
          seriesId: series.id,
          status: "SCHEDULED",
          scheduledAt: {
            gte: graceTime,
          },
        },
        orderBy: {
          scheduledAt: "asc",
        },
        select: SESSION_SELECT,
      });
    }

    // --------------------------------------
    // ADMIN ENDS CURRENT LIVE SESSION
    // --------------------------------------

    if (action === "end") {
      if (!isAdmin) {
        return NextResponse.json(
          {
            success: false,
            message: "Only the admin can end this meeting.",
          },
          { status: 403 }
        );
      }

      const session = await prisma.liveSession.findFirst({
        where: {
          seriesId: series.id,
          status: "LIVE",
        },
        orderBy: {
          scheduledAt: "asc",
        },
        select: SESSION_SELECT,
      });

      if (!session) {
        return NextResponse.json(
          {
            success: false,
            message: "There is no active meeting to end.",
          },
          { status: 400 }
        );
      }

      // Update only if this session is still LIVE.
      const ended = await prisma.liveSession.updateMany({
        where: {
          id: session.id,
          status: "LIVE",
        },
        data: {
          status: "COMPLETED",
          endedAt: new Date(),
        },
      });

      if (ended.count === 0) {
        return NextResponse.json(
          {
            success: false,
            message: "This meeting has already ended.",
          },
          { status: 409 }
        );
      }

      // Disconnect all participants from this occurrence.
      const roomService = new RoomServiceClient(
        livekitUrl,
        apiKey,
        apiSecret
      );

      try {
        await roomService.deleteRoom(session.roomName);
      } catch (roomError) {
        console.error(
          "LiveKit room deletion error:",
          roomError
        );
      }

      return NextResponse.json({
        success: true,
        message: "Live class ended successfully.",
        status: "COMPLETED",
        publicId: series.publicId,
        sessionPublicId: session.publicId,
      });
    }

    // --------------------------------------
    // FIND SESSION FOR JOIN
    // --------------------------------------

    let session = await findCurrentSession();

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          waiting: false,
          message:
            "No upcoming meeting is scheduled for this class.",
          status: "NO_SESSION",
        },
        { status: 404 }
      );
    }

    // --------------------------------------
    // ADMIN STARTS SESSION
    // --------------------------------------

    if (isAdmin && session.status === "SCHEDULED") {
      const earliestStartTime =
        session.scheduledAt.getTime() - EARLY_START_MS;

      if (Date.now() < earliestStartTime) {
        return NextResponse.json(
          {
            success: false,
            waiting: true,
            message:
              "The meeting is not scheduled to start yet.",
            status: "SCHEDULED",
            scheduledAt: session.scheduledAt,
            publicId: series.publicId,
          },
          { status: 409 }
        );
      }

      // Start only if another request has not started it.
      const started = await prisma.liveSession.updateMany({
        where: {
          id: session.id,
          status: "SCHEDULED",
        },
        data: {
          status: "LIVE",
          startedAt: new Date(),
        },
      });

      if (started.count === 0) {
        // Another request may have changed the session.
        session = await prisma.liveSession.findUnique({
          where: {
            id: session.id,
          },
          select: SESSION_SELECT,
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
      } else {
        // Fetch the updated session.
        session = await prisma.liveSession.findUnique({
          where: {
            id: session.id,
          },
          select: SESSION_SELECT,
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
      }
    }

    // --------------------------------------
    // STUDENT WAITS FOR ADMIN
    // --------------------------------------

    if (!isAdmin && session.status === "SCHEDULED") {
      return NextResponse.json(
        {
          success: false,
          waiting: true,
          message:
            "Waiting for the host to start the meeting...",
          status: "SCHEDULED",
          scheduledAt: session.scheduledAt,
          publicId: series.publicId,
        },
        { status: 202 }
      );
    }

    // --------------------------------------
    // VALIDATE SESSION STATUS
    // --------------------------------------

    if (session.status === "COMPLETED") {
      return NextResponse.json(
        {
          success: false,
          waiting: false,
          message: "This meeting has already ended.",
          status: "COMPLETED",
        },
        { status: 403 }
      );
    }

    if (session.status === "CANCELLED") {
      return NextResponse.json(
        {
          success: false,
          waiting: false,
          message: "This meeting has been cancelled.",
          status: "CANCELLED",
        },
        { status: 403 }
      );
    }

    if (session.status !== "LIVE") {
      return NextResponse.json(
        {
          success: false,
          message: "Meeting is not currently available.",
          status: session.status,
        },
        { status: 403 }
      );
    }

    // --------------------------------------
    // VALIDATE ROOM
    // --------------------------------------

    if (!session.roomName) {
      return NextResponse.json(
        {
          success: false,
          message: "Meeting room is not configured.",
        },
        { status: 500 }
      );
    }

    // --------------------------------------
    // CREATE PARTICIPANT IDENTITY
    // --------------------------------------

    const identity = isAdmin
      ? `admin-${session.id}-${randomUUID()}`
      : `student-${session.id}-${randomUUID()}`;

    // --------------------------------------
    // CREATE LIVEKIT TOKEN
    // --------------------------------------

    const token = new AccessToken(apiKey, apiSecret, {
      identity,
      name: participantName,
      ttl: "2h",
    });

    token.addGrant({
      roomJoin: true,
      room: session.roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    const jwt = await token.toJwt();

    console.log(
      `${isAdmin ? "ADMIN" : "STUDENT"} joined series ${series.publicId}, session ${session.publicId}`
    );

    // --------------------------------------
    // SUCCESS RESPONSE
    // --------------------------------------

    return NextResponse.json({
      success: true,
      token: jwt,
      serverUrl: livekitUrl,
      roomName: session.roomName,
      sessionTitle: session.title,
      publicId: series.publicId,
      sessionPublicId: session.publicId,
      participantName,
      participantRole: isAdmin ? "ADMIN" : "STUDENT",
      status: session.status,
      scheduledAt: session.scheduledAt,
    });
  } catch (error) {
    console.error("LiveKit token error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to join the live class.",
      },
      { status: 500 }
    );
  }
}
