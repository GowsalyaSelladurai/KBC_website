import { redirect } from "next/navigation";
import StudentCertificatesClient, {
  type StudentCertificateListItem,
} from "@/portals/student/components/certificates/StudentCertificatesClient";
import { getUser } from "@/shared/services/auth";
import { prisma } from "@/shared/services/prisma";

export const dynamic = "force-dynamic";

export default async function StudentCertificatesPage() {
  const user = await getUser();
  if (!user) {
    redirect("/login");
  }

  if (user.role === "admin") {
    redirect("/admin");
  }

  const userId = Number(user.id);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    redirect("/login");
  }

  const [dbCertificates, coursesCount] = await Promise.all([
    prisma.certificate.findMany({
      where: { userId },
      orderBy: [{ issuedAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        courseId: true,
        issuanceSource: true,
        certificateNumber: true,
        studentName: true,
        courseTitle: true,
        subtitle: true,
        issuedAt: true,
        expiresAt: true,
        fileMimeType: true,
        status: true,
        revokedAt: true,
        revokeReason: true,
        course: {
          select: {
            title: true,
          },
        },
      },
    }),
    prisma.enrollment.count({
      where: {
        userId,
        paymentStatus: "PAID",
      },
    }),
  ]);

  const certificates: StudentCertificateListItem[] = dbCertificates.map(
    (cert) => ({
      id: cert.id,
      courseId: cert.courseId,
      courseName: cert.course?.title ?? null,
      issuanceSource: cert.issuanceSource,
      certificateNumber: cert.certificateNumber,
      studentName: cert.studentName,
      courseTitle: cert.courseTitle,
      subtitle: cert.subtitle,
      issuedAt: cert.issuedAt.toISOString(),
      expiresAt: cert.expiresAt ? cert.expiresAt.toISOString() : null,
      fileMimeType: cert.fileMimeType,
      status: cert.status,
      revokedAt: cert.revokedAt ? cert.revokedAt.toISOString() : null,
      revokeReason: cert.revokeReason,
    }),
  );

  return (
    <StudentCertificatesClient
      studentName={user.name || "Student"}
      certificates={certificates}
      coursesCount={coursesCount}
    />
  );
}
