import { NextRequest } from "next/server";
import { HttpError, route } from "@/shared/utils/api";
import { requireUser } from "@/shared/services/auth";
import { prisma } from "@/shared/services/prisma";
import {
  formatCertificateDate,
  parsePositiveInt,
} from "@/portals/admin/services/certificates/adminCertificates";
import { readPrivateCertificateFile } from "@/portals/student/services/certificates/certificateStorage";
import { generateCertificatePdf } from "@/portals/student/services/certificates/generateCertificatePdf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = route(
  async (req: Request, ctx: { params: { id: string } }) => {
    await requireUser(true);

    const id = parsePositiveInt(ctx.params.id, "Certificate ID");
    const url =
      req instanceof NextRequest
        ? req.nextUrl
        : new URL(req.url, "http://localhost");
    const asAttachment = url.searchParams.get("download") === "1";

    const certificate = await prisma.certificate.findUnique({
      where: { id },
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
        originalFileName: true,
      },
    });

    if (!certificate) {
      throw new HttpError(404, "Certificate not found");
    }

    if (certificate.issuanceSource === "MANUAL_UPLOADED" && certificate.fileKey) {
      const fileBuffer = await readPrivateCertificateFile(certificate.fileKey);
      const mimeType = certificate.fileMimeType || "application/octet-stream";
      const ext =
        mimeType === "application/pdf"
          ? "pdf"
          : mimeType === "image/png"
            ? "png"
            : mimeType === "image/jpeg"
              ? "jpg"
              : mimeType === "image/webp"
                ? "webp"
                : "bin";
      const safeNumber = certificate.certificateNumber.replace(
        /[^A-Za-z0-9_-]/g,
        "",
      );
      const filename = `KBC-Certificate-${safeNumber || certificate.id}.${ext}`;

      return new Response(new Uint8Array(fileBuffer), {
        status: 200,
        headers: {
          "Content-Type": mimeType,
          "Content-Disposition": `${asAttachment ? "attachment" : "inline"}; filename="${filename}"`,
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const baseUrl =
      process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const verificationUrl = `${baseUrl.replace(/\/$/, "")}/verify/${certificate.verificationToken}`;

    const pdfBytes = await generateCertificatePdf({
      studentName: certificate.studentName,
      courseTitle: certificate.courseTitle,
      certificateNumber: certificate.certificateNumber,
      completionDate: formatCertificateDate(certificate.issuedAt),
      verificationUrl,
    });

    const safeNumber = certificate.certificateNumber.replace(
      /[^A-Za-z0-9_-]/g,
      "",
    );
    const filename = `KBC-Certificate-${safeNumber || certificate.id}.pdf`;

    return new Response(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${asAttachment ? "attachment" : "inline"}; filename="${filename}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  },
);
