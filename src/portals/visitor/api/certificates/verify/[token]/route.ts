import { NextResponse } from "next/server";
import { prisma } from "@/shared/services/prisma";
import {
  checkRateLimit,
  getClientIp,
  rateLimitHeaders,
} from "@/shared/services/rateLimit";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: { token: string } },
) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`cert-verify:${ip}`, 30, 5 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { valid: false, error: "Too many verification requests. Please try again later." },
      { status: 429, headers: rateLimitHeaders(limit.retryAfterSeconds) },
    );
  }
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
        expiresAt: true,
        status: true,
        revokedAt: true,
      },
    });

    if (!certificate) {
      return NextResponse.json(
        { valid: false, error: "Certificate not found." },
        { status: 404 },
      );
    }

    const expired = Boolean(
      certificate.status === "ACTIVE" &&
        certificate.expiresAt &&
        certificate.expiresAt.getTime() <= Date.now(),
    );
    const valid = certificate.status === "ACTIVE" && !expired;

    return NextResponse.json(
      {
        valid,
        message: valid
          ? "Certificate is authentic and currently valid."
          : certificate.status === "REVOKED"
            ? "Certificate has been revoked and is no longer valid."
            : expired
              ? "Certificate has expired and is no longer valid."
              : "Certificate status is not recognized.",
        certificate: {
          certificateNumber: certificate.certificateNumber,
          studentName: certificate.studentName,
          courseTitle: certificate.courseTitle,
          issuedAt: certificate.issuedAt,
          expiresAt: certificate.expiresAt,
          status: expired ? "EXPIRED" : certificate.status,
          revokedAt: certificate.revokedAt,
        },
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
