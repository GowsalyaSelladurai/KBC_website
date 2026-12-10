import { readPrivateCertificateFile } from "@/portals/student/services/certificates/certificateStorage";
import { generateCertificatePdf } from "@/portals/student/services/certificates/generateCertificatePdf";

export type DeliverableCertificateRecord = {
  id: number;
  issuanceSource: string;
  certificateNumber: string;
  verificationToken: string;
  studentName: string;
  courseTitle: string;
  issuedAt: Date;
  fileKey: string | null;
  fileMimeType: string | null;
};

function formatCertificateDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function getExtensionFromMime(mimeType: string): string {
  switch (mimeType) {
    case "application/pdf":
      return "pdf";
    case "image/png":
      return "png";
    case "image/jpeg":
      return "jpg";
    case "image/webp":
      return "webp";
    default:
      return "bin";
  }
}

export async function createCertificateFileResponse(
  certificate: DeliverableCertificateRecord,
  options: { asAttachment?: boolean } = {},
): Promise<Response> {
  const disposition = options.asAttachment === false ? "inline" : "attachment";
  const safeNumber = certificate.certificateNumber.replace(
    /[^A-Za-z0-9_-]/g,
    "",
  );

  if (certificate.issuanceSource === "MANUAL_UPLOADED" && certificate.fileKey) {
    const fileBuffer = await readPrivateCertificateFile(certificate.fileKey);
    const mimeType = certificate.fileMimeType || "application/octet-stream";
    const ext = getExtensionFromMime(mimeType);
    const filename = `KBC-Certificate-${safeNumber || certificate.id}.${ext}`;

    return new Response(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Content-Disposition": `${disposition}; filename="${filename}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const verificationUrl = `${baseUrl.replace(/\/$/, "")}/verify/${certificate.verificationToken}`;

  const pdfBytes = await generateCertificatePdf({
    studentName: certificate.studentName,
    courseTitle: certificate.courseTitle,
    certificateNumber: certificate.certificateNumber,
    completionDate: formatCertificateDate(certificate.issuedAt),
    verificationUrl,
  });

  const pdfBody = new Uint8Array(pdfBytes);
  const filename = `KBC-Certificate-${safeNumber || certificate.id}.pdf`;
  return new Response(pdfBody, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${disposition}; filename="${filename}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
