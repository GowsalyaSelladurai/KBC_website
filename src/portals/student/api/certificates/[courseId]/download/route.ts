import { NextResponse } from "next/server";
import { prisma } from "@/shared/services/prisma";
import { getUser } from "@/shared/services/auth";
import { generateCertificatePdf } from "@/portals/student/services/certificates/generateCertificatePdf";

export const dynamic = "force-dynamic";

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

    const certificate = await prisma.certificate.findUnique({
      where: {
        userId_courseId: {
          userId,
          courseId,
        },
      },
      select: {
        certificateNumber: true,
        studentName: true,
        courseTitle: true,
        issuedAt: true,
        verificationToken: true,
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

    const completionDate = new Intl.DateTimeFormat("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    }).format(certificate.issuedAt);

    const baseUrl =
      process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const verificationUrl = `${baseUrl.replace(/\/$/, "")}/verify/${certificate.verificationToken}`;

    const pdfBytes = await generateCertificatePdf({
      studentName: certificate.studentName,
      courseTitle: certificate.courseTitle,
      certificateNumber: certificate.certificateNumber,
      completionDate,
      verificationUrl,
    });

    const safeNumber = certificate.certificateNumber.replace(
      /[^A-Za-z0-9_-]/g,
      ""
    );
    const filename = `KBC-Certificate-${safeNumber || courseId}.pdf`;

    return new Response(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[GET /api/student/certificates/[courseId]/download] Error:", error);
    return NextResponse.json(
      { error: "Unable to generate certificate PDF right now." },
      { status: 500 }
    );
  }
}
