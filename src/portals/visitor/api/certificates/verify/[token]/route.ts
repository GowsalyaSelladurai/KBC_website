import { NextResponse } from "next/server";
import { prisma } from "@/shared/services/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { token: string } },
) {
  const token = params.token?.trim();

  // Validate token format before querying the database.
  if (!token || !/^[a-zA-Z0-9-]{16,128}$/.test(token)) {
    return NextResponse.json(
      { valid: false, error: "Invalid certificate." },
      { status: 400 },
    );
  }

  try {
    const certificate = await prisma.certificate.findUnique({
      where: {
        verificationToken: token,
      },
      select: {
        certificateNumber: true,
        studentName: true,
        courseTitle: true,
        issuedAt: true,
        status: true,
        revokedAt: true,
        revokeReason: true,
      },
    });

    if (!certificate) {
      return NextResponse.json(
        { valid: false, error: "Certificate not found." },
        { status: 404 },
      );
    }

    const valid = certificate.status === "ACTIVE";

    return NextResponse.json(
      {
        valid,
        message: valid
          ? "Certificate is authentic and currently valid."
          : certificate.status === "REVOKED"
            ? "Certificate has been revoked and is no longer valid."
            : "Certificate status is not recognized.",
        certificate: certificate,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    console.error("Certificate verification error:", error);

    return NextResponse.json(
      { valid: false, error: "Unable to verify certificate." },
      { status: 500 },
    );
  }
}
