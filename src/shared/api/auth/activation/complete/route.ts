import { route, ok } from "@/shared/utils/api";
import { completeSchema, completeActivation } from "@/shared/modules/auth";
export const POST = route(async (req) => { const b = completeSchema.parse(await req.json()); await completeActivation(b.setupToken, b.password); return ok({ ok: true }); });
