import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/shared/services/auth";
import { prisma } from "@/shared/services/prisma";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const admin = await requireUser(true);
    const studentId = Number(params.id);

    if (!Number.isSafeInteger(studentId) || studentId <= 0) {
      return NextResponse.json(
        { error: "Valid student ID is required." },
        { status: 400 },
      );
    }

    const body = (await request.json().catch(() => null)) as {
      action?: unknown;
      reason?: unknown;
    } | null;

    const action = body?.action;
    if (action !== "block" && action !== "unblock") {
      return NextResponse.json(
        { error: "Invalid action. Expected 'block' or 'unblock'." },
        { status: 400 },
      );
    }

    const student = await prisma.user.findFirst({
      where: { id: studentId, role: "STUDENT" },
      select: { id: true, status: true },
    });

    if (!student) {
      return NextResponse.json(
        { error: "Student account not found." },
        { status: 404 },
      );
    }

    const reason =
      typeof body?.reason === "string" && body.reason.trim()
        ? body.reason.trim().slice(0, 300)
        : null;

    if (action === "block") {
      const updated = await prisma.user.update({
        where: { id: student.id },
        data: {
          status: "DISABLED",
          sessionId: null,
          blockedAt: new Date(),
          blockedById: Number(admin.id),
          blockReason: reason,
        },
        select: {
          id: true,
          status: true,
          blockedAt: true,
          blockedById: true,
          blockReason: true,
        },
      });

      return NextResponse.json({
        ok: true,
        accountStatus: "BLOCKED",
        user: updated,
      });
    }

    const updated = await prisma.user.update({
      where: { id: student.id },
      data: {
        status: "ACTIVE",
        blockedAt: null,
        blockedById: null,
        blockReason: null,
      },
      select: {
        id: true,
        status: true,
        blockedAt: true,
        blockedById: true,
        blockReason: true,
      },
    });

    return NextResponse.json({
      ok: true,
      accountStatus: "ACTIVE",
      user: updated,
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
        error:
          status === 401 || status === 403
            ? "Admin access required."
            : "Unable to update student account status.",
      },
      { status },
    );
  }
}
