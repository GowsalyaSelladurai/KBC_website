import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { HttpError, ok, route } from "@/shared/utils/api";
import { requireUser } from "@/shared/services/auth";
import { prisma } from "@/shared/services/prisma";
import {
  adminCertificateSelect,
  generateCertificateNumber,
  listAdminCertificates,
  parseOptionalDate,
  parsePositiveInt,
  resolveOptionalCourse,
  resolveStudentRecipient,
  serializeAdminCertificate,
} from "@/portals/admin/services/certificates/adminCertificates";
import {
  deletePrivateCertificateFile,
  saveUploadedCertificateFile,
} from "@/portals/student/services/certificates/certificateStorage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = route(async (req: Request) => {
  await requireUser(true);

  const url =
    req instanceof NextRequest
      ? req.nextUrl
      : new URL(req.url, "http://localhost");
  const pageParam = Number(url.searchParams.get("page") || "1");
  const pageSizeParam = Number(url.searchParams.get("pageSize") || "10");

  const result = await listAdminCertificates({
    q: url.searchParams.get("q") || "",
    status: url.searchParams.get("status") || "",
    source: url.searchParams.get("source") || "",
    expiry: url.searchParams.get("expiry") || "",
    page: pageParam,
    pageSize: pageSizeParam,
  });

  return ok(result);
});

export const POST = route(async (req: Request) => {
  const admin = await requireUser(true);
  const adminId = Number(admin.id);

  const contentType = req.headers.get("content-type") || "";
  let rawUserId: unknown;
  let rawCourseId: unknown;
  let rawCourseTitle: unknown;
  let rawStudentName: unknown;
  let rawCertificateNumber: unknown;
  let rawIssuedAt: unknown;
  let rawExpiresAt: unknown;
  let rawSubtitle: unknown;
  let rawNotes: unknown;
  let rawMode: unknown;
  let uploadedFile: File | null = null;

  if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData();
    rawUserId = formData.get("userId");
    rawCourseId = formData.get("courseId");
    rawCourseTitle = formData.get("courseTitle");
    rawStudentName = formData.get("studentName");
    rawCertificateNumber = formData.get("certificateNumber");
    rawIssuedAt = formData.get("issuedAt");
    rawExpiresAt = formData.get("expiresAt");
    rawSubtitle = formData.get("subtitle");
    rawNotes = formData.get("notes");
    rawMode = formData.get("issuanceSource") || formData.get("mode");
    const fileField = formData.get("file");
    if (fileField instanceof File) {
      uploadedFile = fileField;
    }
  } else {
    const body = (await req.json()) as Record<string, unknown>;
    rawUserId = body.userId;
    rawCourseId = body.courseId;
    rawCourseTitle = body.courseTitle;
    rawStudentName = body.studentName;
    rawCertificateNumber = body.certificateNumber;
    rawIssuedAt = body.issuedAt;
    rawExpiresAt = body.expiresAt;
    rawSubtitle = body.subtitle;
    rawNotes = body.notes;
    rawMode = body.issuanceSource || body.mode;
  }

  const userId = parsePositiveInt(rawUserId, "Student ID");
  const student = await resolveStudentRecipient(userId);

  const courseId =
    rawCourseId !== undefined && rawCourseId !== null && rawCourseId !== ""
      ? parsePositiveInt(rawCourseId, "Course ID")
      : null;
  const course = await resolveOptionalCourse(courseId);

  const courseTitle =
    typeof rawCourseTitle === "string" && rawCourseTitle.trim()
      ? rawCourseTitle.trim()
      : course?.title || "";

  if (!courseTitle) {
    throw new HttpError(400, "Certificate title is required");
  }
  if (courseTitle.length > 200) {
    throw new HttpError(400, "Certificate title must be 200 characters or less");
  }

  const studentName =
    typeof rawStudentName === "string" && rawStudentName.trim()
      ? rawStudentName.trim()
      : student.name.trim();

  if (!studentName) {
    throw new HttpError(400, "Student name is required");
  }
  if (studentName.length > 160) {
    throw new HttpError(400, "Student name must be 160 characters or less");
  }

  const issuedAt = parseOptionalDate(rawIssuedAt, "Issue date") ?? new Date();
  const expiresAt = parseOptionalDate(rawExpiresAt, "Expiry date");

  if (expiresAt && expiresAt <= issuedAt) {
    throw new HttpError(400, "Expiry date must be after the issue date");
  }

  const certificateNumber =
    typeof rawCertificateNumber === "string" && rawCertificateNumber.trim()
      ? rawCertificateNumber.trim()
      : generateCertificateNumber(issuedAt);

  if (certificateNumber.length > 80) {
    throw new HttpError(
      400,
      "Certificate number must be 80 characters or less",
    );
  }

  const subtitle =
    typeof rawSubtitle === "string" && rawSubtitle.trim()
      ? rawSubtitle.trim().slice(0, 240)
      : null;
  const notes =
    typeof rawNotes === "string" && rawNotes.trim()
      ? rawNotes.trim().slice(0, 1000)
      : null;

  const isUpload =
    uploadedFile !== null ||
    rawMode === "MANUAL_UPLOADED" ||
    rawMode === "UPLOADED";

  if (isUpload && !uploadedFile) {
    throw new HttpError(400, "Please upload a certificate PDF or image file");
  }

  let savedFile: Awaited<ReturnType<typeof saveUploadedCertificateFile>> | null =
    null;

  if (isUpload && uploadedFile) {
    savedFile = await saveUploadedCertificateFile(uploadedFile);
  }

  try {
    const created = await prisma.certificate.create({
      data: {
        userId,
        courseId,
        autoCompletionKey: null,
        issuanceSource: isUpload ? "MANUAL_UPLOADED" : "MANUAL_GENERATED",
        certificateNumber,
        verificationToken: randomUUID(),
        studentName,
        courseTitle,
        subtitle,
        notes,
        issuedAt,
        expiresAt,
        fileKey: savedFile?.fileKey ?? null,
        fileMimeType: savedFile?.mimeType ?? null,
        originalFileName: savedFile?.originalFileName ?? null,
        issuedById: Number.isSafeInteger(adminId) && adminId > 0 ? adminId : null,
        status: "ACTIVE",
      },
      select: adminCertificateSelect,
    });

    return ok(
      {
        message: "Certificate assigned successfully",
        certificate: serializeAdminCertificate(created),
      },
      201,
    );
  } catch (error) {
    await deletePrivateCertificateFile(savedFile?.fileKey);

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new HttpError(
        409,
        "A certificate with this certificate number already exists",
      );
    }

    throw error;
  }
});
