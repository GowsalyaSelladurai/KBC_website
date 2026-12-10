import { randomUUID } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/shared/services/prisma";
import { HttpError } from "@/shared/utils/api";

export const VALID_CERTIFICATE_STATUSES = ["ACTIVE", "REVOKED"] as const;
export const VALID_ISSUANCE_SOURCES = [
  "AUTO_COMPLETION",
  "MANUAL_GENERATED",
  "MANUAL_UPLOADED",
] as const;

export function generateCertificateNumber(issuedAt = new Date()): string {
  const year = issuedAt.getUTCFullYear();
  const suffix = randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase();
  return `KBC-${year}-${suffix}`;
}

export function parseOptionalDate(
  value: unknown,
  fieldLabel: string,
): Date | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  if (typeof value !== "string") {
    throw new HttpError(400, `${fieldLabel} must be a valid date string`);
  }
  const parsed = new Date(value.trim());
  if (Number.isNaN(parsed.getTime())) {
    throw new HttpError(400, `${fieldLabel} is not a valid date`);
  }
  return parsed;
}

export function parsePositiveInt(
  value: unknown,
  fieldLabel: string,
): number {
  const num = Number(value);
  if (!Number.isSafeInteger(num) || num <= 0) {
    throw new HttpError(400, `${fieldLabel} must be a valid positive integer`);
  }
  return num;
}

export function formatCertificateDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export const adminCertificateSelect = {
  id: true,
  userId: true,
  courseId: true,
  issuanceSource: true,
  certificateNumber: true,
  verificationToken: true,
  studentName: true,
  courseTitle: true,
  subtitle: true,
  notes: true,
  issuedAt: true,
  expiresAt: true,
  fileMimeType: true,
  originalFileName: true,
  fileKey: true,
  issuedById: true,
  status: true,
  revokedAt: true,
  revokeReason: true,
  createdAt: true,
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
    },
  },
  course: {
    select: {
      id: true,
      title: true,
    },
  },
  issuedBy: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
} satisfies Prisma.CertificateSelect;

type SelectedAdminCertificate = Prisma.CertificateGetPayload<{
  select: typeof adminCertificateSelect;
}>;

/**
 * Serializes a certificate for admin responses without exposing internal storage keys.
 */
export function serializeAdminCertificate(cert: SelectedAdminCertificate) {
  const now = new Date();
  const isExpired = Boolean(cert.expiresAt && cert.expiresAt <= now);

  return {
    id: cert.id,
    userId: cert.userId,
    courseId: cert.courseId,
    issuanceSource: cert.issuanceSource,
    certificateNumber: cert.certificateNumber,
    verificationToken: cert.verificationToken,
    studentName: cert.studentName,
    courseTitle: cert.courseTitle,
    subtitle: cert.subtitle,
    notes: cert.notes,
    issuedAt: cert.issuedAt.toISOString(),
    expiresAt: cert.expiresAt ? cert.expiresAt.toISOString() : null,
    isExpired,
    hasUploadedFile: Boolean(cert.fileKey),
    fileMimeType: cert.fileMimeType,
    originalFileName: cert.originalFileName,
    issuedById: cert.issuedById,
    status: cert.status,
    revokedAt: cert.revokedAt ? cert.revokedAt.toISOString() : null,
    revokeReason: cert.revokeReason,
    createdAt: cert.createdAt.toISOString(),
    student: cert.user,
    course: cert.course,
    issuedBy: cert.issuedBy,
  };
}

export type AdminCertificateStats = {
  total: number;
  active: number;
  expired: number;
  revoked: number;
};

export type AdminCertificateListResult = {
  certificates: ReturnType<typeof serializeAdminCertificate>[];
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
  stats: AdminCertificateStats;
};

export async function listAdminCertificates(params: {
  q?: string;
  status?: string;
  source?: string;
  expiry?: string;
  page?: number;
  pageSize?: number;
}): Promise<AdminCertificateListResult> {
  const query = (params.q || "").trim();
  const statusParam = (params.status || "").trim().toUpperCase();
  const sourceParam = (params.source || "").trim().toUpperCase();
  const expiryParam = (params.expiry || "").trim().toLowerCase();
  const page =
    params.page && Number.isSafeInteger(params.page) && params.page > 0
      ? params.page
      : 1;
  const pageSize =
    params.pageSize &&
    Number.isSafeInteger(params.pageSize) &&
    params.pageSize > 0
      ? Math.min(params.pageSize, 50)
      : 10;

  if (
    statusParam &&
    !VALID_CERTIFICATE_STATUSES.includes(
      statusParam as (typeof VALID_CERTIFICATE_STATUSES)[number],
    )
  ) {
    throw new HttpError(400, "Invalid status filter. Use ACTIVE or REVOKED.");
  }

  if (
    sourceParam &&
    !VALID_ISSUANCE_SOURCES.includes(
      sourceParam as (typeof VALID_ISSUANCE_SOURCES)[number],
    )
  ) {
    throw new HttpError(400, "Invalid issuance source filter.");
  }

  const now = new Date();
  const andFilters: Prisma.CertificateWhereInput[] = [];

  if (expiryParam === "expired") {
    andFilters.push({ expiresAt: { lte: now } });
  } else if (expiryParam === "valid") {
    andFilters.push({ OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] });
  } else if (expiryParam === "none") {
    andFilters.push({ expiresAt: null });
  }

  if (query) {
    andFilters.push({
      OR: [
        { certificateNumber: { contains: query, mode: "insensitive" } },
        { studentName: { contains: query, mode: "insensitive" } },
        { courseTitle: { contains: query, mode: "insensitive" } },
        { user: { email: { contains: query, mode: "insensitive" } } },
      ],
    });
  }

  const where: Prisma.CertificateWhereInput = {
    ...(statusParam ? { status: statusParam } : {}),
    ...(sourceParam ? { issuanceSource: sourceParam } : {}),
    ...(andFilters.length > 0 ? { AND: andFilters } : {}),
  };

  const [records, filteredCount, total, active, revoked, expired] =
    await Promise.all([
      prisma.certificate.findMany({
        where,
        orderBy: [{ issuedAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: adminCertificateSelect,
      }),
      prisma.certificate.count({ where }),
      prisma.certificate.count(),
      prisma.certificate.count({ where: { status: "ACTIVE" } }),
      prisma.certificate.count({ where: { status: "REVOKED" } }),
      prisma.certificate.count({ where: { expiresAt: { lte: now } } }),
    ]);

  const totalPages = Math.max(1, Math.ceil(filteredCount / pageSize));

  return {
    certificates: records.map(serializeAdminCertificate),
    pagination: {
      page,
      pageSize,
      totalCount: filteredCount,
      totalPages,
    },
    stats: {
      total,
      active,
      expired,
      revoked,
    },
  };
}

export async function resolveStudentRecipient(userId: number) {
  const student = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
    },
  });

  if (!student || student.role !== "STUDENT") {
    throw new HttpError(404, "Student not found");
  }

  return student;
}

export async function resolveOptionalCourse(courseId: number | null) {
  if (courseId === null) return null;

  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, title: true },
  });

  if (!course) {
    throw new HttpError(404, "Selected course not found");
  }

  return course;
}
