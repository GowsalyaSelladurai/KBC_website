import { route, ok } from "@/shared/utils/api"; import { requireUser } from "@/shared/services/auth"; import { staffEnrollSchema, enrollByStaff } from "@/shared/modules/enrollment";
// Same enrolment + account-activation pipeline as online self-enrolment; only the payment step differs (recorded by staff).
export const POST = route(async (req) => { await requireUser(true); return ok(await enrollByStaff(staffEnrollSchema.parse(await req.json()) as Parameters<typeof enrollByStaff>[0]), 201); });
