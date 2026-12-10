import { getUser } from "@/shared/services/auth";
import { prisma } from "@/shared/services/prisma";

export type LearningValidationError = {
  valid: false;
  status: number;
  error: string;
};

export type AccessDenialReason =
  | "INVALID_INPUT"
  | "UNAUTHENTICATED"
  | "NOT_ENROLLED"
  | "PAYMENT_REQUIRED"
  | "ENROLLMENT_EXPIRED"
  | "ENROLLMENT_CANCELLED"
  | "COURSE_UNAVAILABLE";

export type CourseAccessCheckResult =
  | {
      allowed: true;
      mode: "authenticated-enrolled";
      studentKey: string;
      userId: number;
      courseId: string;
      numericCourseId: number;
      enrollmentExpiresAt: Date;
      warning: string;
    }
  | {
      allowed: false;
      status: number;
      reason: AccessDenialReason;
      error: string;
    };

export type CourseAccessVerifier = (params: {
  studentKey?: unknown;
  courseId: unknown;
}) => Promise<CourseAccessCheckResult>;

const SAFE_ID_REGEX = /^[A-Za-z0-9._:@-]+$/;

export function validateIdentifier(
  raw: unknown,
  label: string,
): { valid: true; value: string } | LearningValidationError {
  if (typeof raw !== "string") {
    return {
      valid: false,
      status: 400,
      error: `${label} must be a non-empty string.`,
    };
  }

  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 128 || !SAFE_ID_REGEX.test(trimmed)) {
    return {
      valid: false,
      status: 400,
      error: `${label} is invalid.`,
    };
  }

  return { valid: true, value: trimmed };
}

export function parsePositiveIntId(
  raw: unknown,
  label: string,
): { valid: true; value: number } | LearningValidationError {
  if (typeof raw === "number") {
    if (!Number.isInteger(raw) || raw <= 0) {
      return {
        valid: false,
        status: 400,
        error: `${label} must be a positive integer.`,
      };
    }
    return { valid: true, value: raw };
  }

  if (typeof raw !== "string") {
    return {
      valid: false,
      status: 400,
      error: `${label} must be a positive integer.`,
    };
  }

  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return {
      valid: false,
      status: 400,
      error: `${label} is invalid.`,
    };
  }

  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return {
      valid: false,
      status: 400,
      error: `${label} is invalid.`,
    };
  }

  return { valid: true, value: parsed };
}

/**
 * Server-side course learning access boundary:
 * 1. Authenticates the current user via `getUser()`.
 * 2. Parses `courseId` as a positive integer matching Prisma `Course.id`.
 * 3. Verifies the target course exists, is `PUBLISHED`, and is `active`.
 * 4. Verifies the authenticated user has a `PAID`, unexpired `Enrollment` for the course.
 */
export const verifyCourseLearningAccess: CourseAccessVerifier = async ({
  courseId,
}) => {
  const user = await getUser();
  if (!user) {
    return {
      allowed: false,
      status: 401,
      reason: "UNAUTHENTICATED",
      error: "Authentication required. Please log in to access this course.",
    };
  }

  const userIdCheck = parsePositiveIntId(user.id, "userId");
  if (userIdCheck.valid === false) {
    return {
      allowed: false,
      status: 401,
      reason: "UNAUTHENTICATED",
      error: "Authenticated user session is invalid.",
    };
  }

  const courseCheck = parsePositiveIntId(courseId, "courseId");
  if (courseCheck.valid === false) {
    return {
      allowed: false,
      status: courseCheck.status,
      reason: "INVALID_INPUT",
      error: courseCheck.error,
    };
  }

  const [course, enrollment] = await Promise.all([
    prisma.course.findFirst({
      where: {
        id: courseCheck.value,
        status: "PUBLISHED",
        active: true,
      },
      select: { id: true },
    }),
    prisma.enrollment.findUnique({
      where: {
        userId_courseId: {
          userId: userIdCheck.value,
          courseId: courseCheck.value,
        },
      },
      select: {
        id: true,
        userId: true,
        paymentStatus: true,
        expiresAt: true,
      },
    }),
  ]);

  if (!course) {
    return {
      allowed: false,
      status: 404,
      reason: "COURSE_UNAVAILABLE",
      error: "Published course not found.",
    };
  }

  if (!enrollment || enrollment.userId !== userIdCheck.value) {
    return {
      allowed: false,
      status: 403,
      reason: "NOT_ENROLLED",
      error: "You are not enrolled in this course.",
    };
  }

  if (enrollment.paymentStatus !== "PAID") {
    return {
      allowed: false,
      status: 403,
      reason: "PAYMENT_REQUIRED",
      error: "Paid enrollment is required to access this course.",
    };
  }

  if (enrollment.expiresAt.getTime() <= Date.now()) {
    return {
      allowed: false,
      status: 403,
      reason: "ENROLLMENT_EXPIRED",
      error: "Your enrollment for this course has expired.",
    };
  }

  return {
    allowed: true,
    mode: "authenticated-enrolled",
    studentKey: String(userIdCheck.value),
    userId: userIdCheck.value,
    courseId: String(course.id),
    numericCourseId: course.id,
    enrollmentExpiresAt: enrollment.expiresAt,
    warning: "",
  };
};
