import { redirect } from "next/navigation";
import StudentCertificatesClient, {
  type StudentCertificateListItem,
} from "@/components/certificates/StudentCertificatesClient";
import { getUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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
      orderBy: { issuedAt: "desc" },
      select: {
        id: true,
        courseId: true,
        certificateNumber: true,
        studentName: true,
        courseTitle: true,
        issuedAt: true,
        status: true,
        revokedAt: true,
        revokeReason: true,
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
      certificateNumber: cert.certificateNumber,
      studentName: cert.studentName,
      courseTitle: cert.courseTitle,
      issuedAt: cert.issuedAt.toISOString(),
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
