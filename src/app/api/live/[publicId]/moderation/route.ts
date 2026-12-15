import { NextRequest, NextResponse } from "next/server";
import {
  RoomServiceClient,
  ParticipantPermission,
  TrackSource,
} from "livekit-server-sdk";
import { prisma } from "@/shared/services/prisma";
import { getUser } from "@/shared/services/auth";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ publicId: string }>;
};

const SESSION_SELECT = {
  id: true,
  publicId: true,
  roomName: true,
  status: true,
} as const;

const VALID_REASONS = [
  "print-screen",
  "snipping-tool",
  "mac-screenshot",
  "screen-record",
  "print",
];

function jsonError(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}

function normalizedRole(role: unknown) {
  return String(role ?? "").trim().toLowerCase();
}

async function getLiveContext(publicId: string) {
  const series = await prisma.liveClassSeries.findUnique({
    where: { publicId },
    select: { id: true, isActive: true, courseId: true },
  });

  if (!series || !series.isActive) {
    return { error: "Live class not found or inactive.", status: 404 as const };
  }

  const session = await prisma.liveSession.findFirst({
    where: { seriesId: series.id, status: "LIVE" },
    orderBy: { scheduledAt: "asc" },
    select: SESSION_SELECT,
  });

  if (!session) {
    return { error: "There is no active live session.", status: 404 as const };
  }

  if (!session.roomName) {
    return { error: "LiveKit room is not configured.", status: 500 as const };
  }

  return { series, session };
}

function getLiveKitClient() {
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  const livekitUrl =
    process.env.LIVEKIT_URL || process.env.NEXT_PUBLIC_LIVEKIT_URL;

  if (!apiKey || !apiSecret || !livekitUrl) {
    throw new Error("LiveKit configuration is missing.");
  }

  return new RoomServiceClient(livekitUrl, apiKey, apiSecret);
}

async function findStudentParticipant(
  roomService: RoomServiceClient,
  roomName: string,
  sessionId: number,
  studentId: number
) {
  const participants = await roomService.listParticipants(roomName);
  const prefix = `student-${sessionId}-${studentId}-`;
  return participants.find((p) => p.identity.startsWith(prefix));
}

/** Turn publishing on/off for a student (livekit-server-sdk v2). */
async function setStudentPublishing(
  roomService: RoomServiceClient,
  roomName: string,
  identity: string,
  canPublish: boolean
) {
  await roomService.updateParticipant(roomName, identity, {
    permission: new ParticipantPermission({
      canSubscribe: true,
      canPublish,
      canPublishData: canPublish,
      canPublishSources: canPublish
        ? [TrackSource.CAMERA, TrackSource.MICROPHONE]
        : [],
    }),
  });
}

// --------------------------------------
// GET: ADMIN MODERATION ALERTS
// --------------------------------------

export async function GET(_request: NextRequest, { params }: RouteContext) {
  try {
    const user = await getUser();
    if (!user) return jsonError("Please log in again.", 401);

    if (normalizedRole(user.role) !== "admin") {
      return jsonError("Admins only.", 403);
    }

    const { publicId } = await params;
    const context = await getLiveContext(publicId);

    if ("error" in context) {
      return jsonError(context.error, context.status);
    }

    const alerts = await prisma.liveCaptureAttempt.findMany({
      where: {
        sessionId: context.session.id,
        status: "PAUSED",
        isPaused: true,
      },
      select: {
        id: true,
        studentId: true,
        attemptCount: true,
        status: true,
        isPaused: true,
        lastReason: true,
        lastAttemptAt: true,
        pausedAt: true,
        student: { select: { name: true, email: true } },
      },
      orderBy: { lastAttemptAt: "desc" },
    });

    return NextResponse.json({ success: true, alerts });
  } catch (error) {
    console.error("Moderation GET error:", error);
    return jsonError("Unable to load moderation alerts.", 500);
  }
}

// --------------------------------------
// POST: REPORT / STATUS / CONTINUE / EXIT
// --------------------------------------

export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const user = await getUser();
    if (!user) return jsonError("Please log in again.", 401);

    const userRole = normalizedRole(user.role);
    const isStudent = userRole === "student";
    const isAdmin = userRole === "admin";

    const { publicId } = await params;
    const body = await request.json();
    const action = body.action;

    if (!["report", "status", "continue", "exit"].includes(action)) {
      return jsonError("Invalid moderation action.", 400);
    }

    if ((action === "report" || action === "status") && !isStudent) {
      return jsonError("Only students can use this action.", 403);
    }

    if ((action === "continue" || action === "exit") && !isAdmin) {
      return jsonError("Only admins can moderate students.", 403);
    }

    const context = await getLiveContext(publicId);
    if ("error" in context) {
      return jsonError(context.error, context.status);
    }

    const { series, session } = context;

    // --------------------------------------
    // STUDENT STATUS (polled by student page)
    // --------------------------------------

    if (action === "status") {
      const current = await prisma.liveCaptureAttempt.findUnique({
        where: {
          sessionId_studentId: { sessionId: session.id, studentId: user.id },
        },
        select: { status: true, isPaused: true },
      });

      return NextResponse.json({
        success: true,
        status: current?.status ?? "OK",
        isPaused: current?.isPaused ?? false,
      });
    }

    const roomService = getLiveKitClient();

    // --------------------------------------
    // STUDENT REPORT
    // --------------------------------------

    if (action === "report") {
      if (!series.courseId) {
        return jsonError("This class has no linked course.", 403);
      }

      const enrollment = await prisma.enrollment.findFirst({
        where: {
          userId: user.id,
          courseId: series.courseId,
          paymentStatus: "PAID",
          expiresAt: { gte: new Date() },
        },
        select: { id: true },
      });

      if (!enrollment) {
        return jsonError("You are not enrolled in this course.", 403);
      }

      const reason = VALID_REASONS.includes(body.reason)
        ? String(body.reason)
        : "unknown";

      const existing = await prisma.liveCaptureAttempt.findUnique({
        where: {
          sessionId_studentId: { sessionId: session.id, studentId: user.id },
        },
        select: { status: true },
      });

      if (existing?.status === "REMOVED") {
        return jsonError("You were removed from this class.", 403);
      }

      const attempt = await prisma.liveCaptureAttempt.upsert({
        where: {
          sessionId_studentId: { sessionId: session.id, studentId: user.id },
        },
        create: {
          sessionId: session.id,
          studentId: user.id,
          attemptCount: 1,
          status: "WARNING",
          lastReason: reason,
          lastAttemptAt: new Date(),
        },
        update: {
          attemptCount: { increment: 1 },
          lastReason: reason,
          lastAttemptAt: new Date(),
        },
      });

      // 1st attempt: warning only
      if (attempt.attemptCount === 1) {
        return NextResponse.json({
          success: true,
          attemptCount: 1,
          action: "WARNING",
          message:
            "Warning: Screenshot / screen recording is not allowed. Next time your audio and video will be paused and the admin will be notified.",
        });
      }

      // already paused
      if (attempt.isPaused) {
        return NextResponse.json({
          success: true,
          attemptCount: attempt.attemptCount,
          action: "PAUSED",
          message:
            "Your audio and video are paused. Please wait for the admin.",
        });
      }

      // 2nd attempt: pause audio + video, alert admin
      const mutedTrackSids: string[] = [];

      try {
        const participant = await findStudentParticipant(
          roomService,
          session.roomName,
          session.id,
          user.id
        );

        if (participant) {
          for (const track of participant.tracks ?? []) {
            // LiveKit TrackType: AUDIO = 0, VIDEO = 1
            const isAudioOrVideo = track.type === 0 || track.type === 1;
            if (!isAudioOrVideo || track.muted) continue;

            try {
              await roomService.mutePublishedTrack(
                session.roomName,
                participant.identity,
                track.sid,
                true
              );
              mutedTrackSids.push(track.sid);
            } catch (muteError) {
              console.error("Unable to mute track:", track.sid, muteError);
            }
          }

          try {
            await setStudentPublishing(
              roomService,
              session.roomName,
              participant.identity,
              false
            );
          } catch (permError) {
            console.error("Unable to revoke publish permission:", permError);
          }
        }
      } catch (lkError) {
        // Even if LiveKit fails, the admin must still get the alert.
        console.error("LiveKit pause error:", lkError);
      }

      await prisma.liveCaptureAttempt.update({
        where: { id: attempt.id },
        data: {
          status: "PAUSED",
          isPaused: true,
          mutedTrackSids,
          pausedAt: new Date(),
          resolvedAt: null,
        },
      });

      return NextResponse.json({
        success: true,
        attemptCount: attempt.attemptCount,
        action: "PAUSED",
        message:
          "Your audio and video have been paused. Please wait for the admin.",
      });
    }

    // --------------------------------------
    // ADMIN CONTINUE / EXIT
    // --------------------------------------

    const studentId = Number(body.studentId);

    if (!Number.isInteger(studentId) || studentId <= 0) {
      return jsonError("A valid student ID is required.", 400);
    }

    let participant: Awaited<ReturnType<typeof findStudentParticipant>>;

    try {
      participant = await findStudentParticipant(
        roomService,
        session.roomName,
        session.id,
        studentId
      );
    } catch (lkError) {
      console.error("Unable to list participants:", lkError);
      participant = undefined;
    }

    // ADMIN CONTINUE
    if (action === "continue") {
      const attempt = await prisma.liveCaptureAttempt.findUnique({
        where: {
          sessionId_studentId: { sessionId: session.id, studentId },
        },
      });

      if (!attempt) return jsonError("Moderation record not found.", 404);

      if (!attempt.isPaused) {
        return jsonError("This student is not currently paused.", 409);
      }

      if (participant) {
        try {
          await setStudentPublishing(
            roomService,
            session.roomName,
            participant.identity,
            true
          );
        } catch (permError) {
          console.error("Unable to restore publish permission:", permError);
          return jsonError(
            "Unable to restore student permissions. Please retry.",
            500
          );
        }

        for (const trackSid of attempt.mutedTrackSids) {
          try {
            await roomService.mutePublishedTrack(
              session.roomName,
              participant.identity,
              trackSid,
              false
            );
          } catch (unmuteError) {
            console.warn("Skipped unmute for track:", trackSid, unmuteError);
          }
        }
      }

      await prisma.liveCaptureAttempt.update({
        where: { id: attempt.id },
        data: {
          status: "RESUMED",
          isPaused: false,
          mutedTrackSids: [],
          resolvedAt: new Date(),
        },
      });

      return NextResponse.json({
        success: true,
        action: "RESUMED",
        message: "Student can continue the class.",
      });
    }

    // ADMIN EXIT (works for ANY student, even with no capture record)
    if (action === "exit") {
      // Save first so the student cannot rejoin even if LiveKit fails.
      await prisma.liveCaptureAttempt.upsert({
        where: {
          sessionId_studentId: { sessionId: session.id, studentId },
        },
        create: {
          sessionId: session.id,
          studentId,
          attemptCount: 0,
          status: "REMOVED",
          resolvedAt: new Date(),
        },
        update: {
          status: "REMOVED",
          isPaused: false,
          mutedTrackSids: [],
          resolvedAt: new Date(),
        },
      });

      if (participant) {
        try {
          await roomService.removeParticipant(
            session.roomName,
            participant.identity
          );
        } catch (removeError) {
          console.error("Unable to remove participant:", removeError);
        }
      }

      return NextResponse.json({
        success: true,
        action: "REMOVED",
        message: "Student has been removed from the live class.",
      });
    }

    return jsonError("Unable to process moderation request.", 400);
  } catch (error) {
    console.error("Moderation POST error:", error);
    return jsonError("Unable to process moderation request.", 500);
  }
}