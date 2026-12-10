import { Prisma } from "@prisma/client";
import { randomUUID } from "crypto";
import { prisma } from "@/shared/services/prisma";
import { getCourseProgression } from "@/shared/services/learning/progression";

type IssueCertificateParams = {
  userId: number;
  courseId: number;
};

export function buildAutoCompletionKey(
  userId: number,
  courseId: number,
): string {
  return `auto:${userId}:${courseId}`;
}

export async function issueCertificateIfEligible({
  userId,
  courseId,
}: IssueCertificateParams) {
  // 1. Verify the student's enrollment is paid and still active.
  const enrollment = await prisma.enrollment.findUnique({
    where: {
      userId_courseId: {
        userId,
        courseId,
      },
    },
    select: {
      userId: true,
      courseId: true,
      paymentStatus: true,
      expiresAt: true,
    },
  });

  if (
    !enrollment ||
    enrollment.paymentStatus !== "PAID" ||
    enrollment.expiresAt <= new Date()
  ) {
    return {
      eligible: false,
      reason: "ENROLLMENT_INVALID",
      certificate: null,
    };
  }

  // 2. Retrieve the existing course progression.
  const progression = await getCourseProgression({
    userId,
    courseId,
  });

  // 3. Verify every eligible lesson has been completed.
  const { totalEligibleLessons, completedLessons } = progression.summary;

  if (totalEligibleLessons === 0 || completedLessons !== totalEligibleLessons) {
    return {
      eligible: false,
      reason: "COURSE_INCOMPLETE",
      certificate: null,
    };
  }

  const autoCompletionKey = buildAutoCompletionKey(userId, courseId);

  // 4. Return the certificate if one was already issued.
  const existingCertificate = await prisma.certificate.findUnique({
    where: {
      autoCompletionKey,
    },
  });

  if (existingCertificate) {
    return {
      eligible: true,
      alreadyIssued: true,
      certificate: existingCertificate,
    };
  }

  // 5. Get the student's name.
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true },
  });

  if (!user || !user.name?.trim()) {
    throw new Error("Student name not found.");
  }

  // 6. Generate unique certificate identifiers.
  const year = new Date().getFullYear();
  const uniqueSuffix = randomUUID()
    .replace(/-/g, "")
    .slice(0, 12)
    .toUpperCase();

  const certificateNumber = `KBC-${year}-${uniqueSuffix}`;
  const verificationToken = randomUUID();

  // 7. Create the certificate.
  try {
    const certificate = await prisma.certificate.create({
      data: {
        userId,
        courseId,
        autoCompletionKey,
        issuanceSource: "AUTO_COMPLETION",
        certificateNumber,
        verificationToken,
        studentName: user.name.trim(),
        courseTitle: progression.courseTitle,
      },
    });

    return {
      eligible: true,
      alreadyIssued: false,
      certificate,
    };
  } catch (error) {
    // If concurrent requests attempted issuance, retrieve the existing record.
    if (
      error instanceof (Prisma as any).PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const existing = await prisma.certificate.findUnique({
        where: {
          autoCompletionKey,
        },
      });

      if (existing) {
        return {
          eligible: true,
          alreadyIssued: true,
          certificate: existing,
        };
      }
    }

    throw error;
  }
}
