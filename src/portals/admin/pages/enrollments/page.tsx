import EnrollmentRequestsManager from "@/portals/admin/components/EnrollmentRequestsManager";
import { requireAdminPage } from "@/portals/admin/services/admin-guard";
import {
  getAcademyEnrollmentConfig,
  listEnrollmentRequestsForAdmin,
} from "@/shared/modules/enrollment";

export const dynamic = "force-dynamic";

export default async function AdminEnrollmentsPage() {
  await requireAdminPage();
  const [pageData, config] = await Promise.all([
    listEnrollmentRequestsForAdmin({ page: 1, pageSize: 20 }),
    getAcademyEnrollmentConfig(),
  ]);

  return (
    <EnrollmentRequestsManager
      initialRequests={JSON.parse(JSON.stringify(pageData.requests))}
      initialPagination={pageData.pagination}
      initialStats={pageData.stats}
      initialConfig={config}
    />
  );
}
