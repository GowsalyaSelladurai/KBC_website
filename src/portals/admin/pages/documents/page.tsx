import AdminCertificatesClient from "@/portals/admin/components/certificates/AdminCertificatesClient";
import { requireAdminPage } from "@/portals/admin/services/admin-guard";
import { listAdminCertificates } from "@/portals/admin/services/certificates/adminCertificates";
import { prisma } from "@/shared/services/prisma";

export const dynamic = "force-dynamic";

export default async function AdminDocumentsPage() {
  await requireAdminPage();
  const [initialData, courses] = await Promise.all([
    listAdminCertificates({ page: 1, pageSize: 10 }),
    prisma.course.findMany({
      orderBy: { title: "asc" },
      select: { id: true, title: true },
    }),
  ]);

  return (
    <AdminCertificatesClient
      initialData={initialData}
      initialCourses={courses}
    />
  );
}
