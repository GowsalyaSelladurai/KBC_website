import { NextRequest } from "next/server";
import { route, ok } from "@/shared/utils/api";
import { PRIVATE_NO_STORE_HEADERS } from "@/shared/utils/csrf";
import { requireUser } from "@/shared/services/auth";
import {
  getAcademyEnrollmentConfig,
  listEnrollmentRequestsForAdmin,
} from "@/shared/modules/enrollment";

export const dynamic = "force-dynamic";

export const GET = route(async (req: NextRequest) => {
  await requireUser(true);
  const sp = req.nextUrl.searchParams;
  const page = Number(sp.get("page") ?? 1);
  const pageSize = Number(sp.get("pageSize") ?? 20);
  const status = sp.get("status") ?? "all";
  const search = sp.get("search") ?? "";

  const [pageData, config] = await Promise.all([
    listEnrollmentRequestsForAdmin({ page, pageSize, status, search }),
    getAcademyEnrollmentConfig(),
  ]);
  return ok({ ...pageData, config }, 200, PRIVATE_NO_STORE_HEADERS);
});
