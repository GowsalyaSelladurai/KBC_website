import { route, ok } from "@/shared/utils/api";
import { requireUser } from "@/shared/services/auth";
import {
  academySettingsSchema,
  getAcademyEnrollmentConfig,
  updateAcademyEnrollmentConfig,
} from "@/shared/modules/enrollment";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await requireUser(true);
  return ok(await getAcademyEnrollmentConfig());
});

export const PUT = route(async (req) => {
  const admin = await requireUser(true);
  const body = academySettingsSchema.parse(await req.json());
  const updated = await updateAcademyEnrollmentConfig(Number(admin.id), body);
  return ok(updated);
});
