import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/shared/services/auth";
import {
  applyAdminCourseCaptureAction,
  listAdminCourseCaptureAlerts,
} from "@/shared/services/learning/captureModeration";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireUser(true);
    const alerts = await listAdminCourseCaptureAlerts();
    return NextResponse.json({ success: true, alerts });
  } catch (err) {
    const status =
      typeof err === "object" &&
      err !== null &&
      "status" in err &&
      typeof (err as { status?: unknown }).status === "number"
        ? (err as { status: number }).status
        : 500;
    return NextResponse.json(
      {
        success: false,
        error:
          status === 401 || status === 403
            ? "Admin access required."
            : "Unable to load course capture alerts.",
      },
      { status },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireUser(true);
    const body = (await request.json().catch(() => null)) as {
      id?: unknown;
      action?: unknown;
    } | null;

    const id = Number(body?.id);
    const action = body?.action;

    if (!Number.isSafeInteger(id) || id === 0) {
      return NextResponse.json(
        { success: false, error: "Valid alert ID is required." },
        { status: 400 },
      );
    }

    if (action !== "resume" && action !== "restrict") {
      return NextResponse.json(
        { success: false, error: "Invalid moderation action." },
        { status: 400 },
      );
    }

    const updated = await applyAdminCourseCaptureAction({
      id,
      action,
      adminUserId: Number(admin.id),
    });

    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Capture alert not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      alert: {
        id: updated.id,
        status: updated.status,
        isPaused: updated.isPaused,
        resolvedAt: updated.resolvedAt ? updated.resolvedAt.toISOString() : null,
      },
    });
  } catch (err) {
    const status =
      typeof err === "object" &&
      err !== null &&
      "status" in err &&
      typeof (err as { status?: unknown }).status === "number"
        ? (err as { status: number }).status
        : 500;
    return NextResponse.json(
      {
        success: false,
        error:
          status === 401 || status === 403
            ? "Admin access required."
            : "Unable to update capture moderation.",
      },
      { status },
    );
  }
}
