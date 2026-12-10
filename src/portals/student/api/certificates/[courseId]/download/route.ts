import { NextResponse } from "next/server";
import { prisma } from "@/shared/services/prisma";
import { getUser } from "@/shared/services/auth";
import { createCertificateFileResponse } from "@/portals/student/services/certificates/studentCertificates";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = {
  params: { courseId: string };
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const user = await getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    if (user.role !== "student") {
      return NextResponse.json(
        { error: "Only students can download their certificates" },
        { status: 403 }
      );
    }

    const userId = Number(user.id);
    const courseId = Number(context.params.courseId);

    if (
      !Number.isSafeInteger(userId) ||
      userId <= 0 ||
      !Number.isSafeInteger(courseId) ||
      courseId <= 0
    ) {
      return NextResponse.json(
        { error: "Invalid course ID" },
        { status: 400 }
      );
    }

    const certificate = await prisma.certificate.findFirst({
      where: {
        userId,
        courseId,
      },
      orderBy: {
        issuedAt: "desc",
      },
      select: {
        id: true,
        issuanceSource: true,
        certificateNumber: true,
        studentName: true,
        courseTitle: true,
        issuedAt: true,
        verificationToken: true,
        fileKey: true,
        fileMimeType: true,
        status: true,
      },
    });

    if (!certificate) {
      return NextResponse.json(
        { error: "Certificate not found" },
        { status: 404 }
      );
    }

    if (certificate.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "This certificate has been revoked and cannot be downloaded." },
        { status: 403 }
      );
    }

    return await createCertificateFileResponse(certificate, {
      asAttachment: true,
    });
  } catch (error) {
    console.error("[GET /api/student/certificates/[courseId]/download] Error:", error);
    return NextResponse.json(
      { error: "Unable to generate certificate PDF right now." },
      { status: 500 }
    );
  }
}
