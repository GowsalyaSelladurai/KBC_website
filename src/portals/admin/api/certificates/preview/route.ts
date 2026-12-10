import { HttpError, route } from "@/shared/utils/api";
import { requireUser } from "@/shared/services/auth";
import {
  formatCertificateDate,
  generateCertificateNumber,
  parseOptionalDate,
} from "@/portals/admin/services/certificates/adminCertificates";
import { generateCertificatePdf } from "@/portals/student/services/certificates/generateCertificatePdf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const POST = route(async (req: Request) => {
  await requireUser(true);

  const body = (await req.json()) as Record<string, unknown>;
  const studentName =
    typeof body.studentName === "string" ? body.studentName.trim() : "";
  const courseTitle =
    typeof body.courseTitle === "string" ? body.courseTitle.trim() : "";

  if (!studentName) {
    throw new HttpError(400, "Student name is required for preview");
  }
  if (!courseTitle) {
    throw new HttpError(400, "Certificate title is required for preview");
  }

  const issuedAt = parseOptionalDate(body.issuedAt, "Issue date") ?? new Date();
  const certificateNumber =
    typeof body.certificateNumber === "string" && body.certificateNumber.trim()
      ? body.certificateNumber.trim()
      : generateCertificateNumber(issuedAt);

  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const verificationUrl = `${baseUrl.replace(/\/$/, "")}/verify/preview`;

  const pdfBytes = await generateCertificatePdf({
    studentName,
    courseTitle,
    certificateNumber,
    completionDate: formatCertificateDate(issuedAt),
    verificationUrl,
  });

  return new Response(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="certificate-preview.pdf"',
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
