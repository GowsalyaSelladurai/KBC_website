import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/shared/services/auth";
import { prisma } from "@/shared/services/prisma";
import { createCertificateFileResponse } from "@/portals/student/services/certificates/studentCertificates";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = {
  params: { certificateId: string };
};

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const user = await getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 },
      );
    }

    if (user.role !== "student") {
      return NextResponse.json(
        { error: "Only students can download their certificates" },
        { status: 403 },
      );
    }

    const userId = Number(user.id);
    const certificateId = Number(context.params.certificateId);

    if (
      !Number.isSafeInteger(userId) ||
      userId <= 0 ||
      !Number.isSafeInteger(certificateId) ||
      certificateId <= 0
    ) {
      return NextResponse.json(
        { error: "Invalid certificate ID" },
        { status: 400 },
      );
    }

    const certificate = await prisma.certificate.findFirst({
      where: {
        id: certificateId,
        userId,
      },
      select: {
        id: true,
        issuanceSource: true,
        certificateNumber: true,
        verificationToken: true,
        studentName: true,
        courseTitle: true,
        issuedAt: true,
        fileKey: true,
        fileMimeType: true,
        status: true,
      },
    });

    if (!certificate) {
      return NextResponse.json(
        { error: "Certificate not found" },
        { status: 404 },
      );
    }

    if (certificate.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "This certificate has been revoked and cannot be downloaded." },
        { status: 403 },
      );
    }

    const inline = request.nextUrl.searchParams.get("inline") === "1";

    return await createCertificateFileResponse(certificate, {
      asAttachment: !inline,
    });
  } catch (error) {
    console.error(
      "[GET /api/student/certificates/item/[certificateId]/download] Error:",
      error,
    );
    return NextResponse.json(
      { error: "Unable to download certificate right now." },
      { status: 500 },
    );
  }
}
