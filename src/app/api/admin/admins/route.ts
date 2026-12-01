import { route, ok } from "@/lib/api"; import { requireSuperAdmin } from "@/lib/auth"; import { createAdmin, createAdminSchema, listAdmins } from "@/modules/auth";
// Admin account management — Super Administrators only (401 without a session, 403 for students and regular admins).
export const GET = route(async () => { await requireSuperAdmin(); return ok({ admins: await listAdmins() }); });
export const POST = route(async (req) => { await requireSuperAdmin(); return ok({ admin: await createAdmin(createAdminSchema.parse(await req.json())) }, 201); });
