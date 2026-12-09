import { route, ok } from "@/shared/utils/api";
import { verifyCodeSchema, verifyActivationCode } from "@/shared/modules/auth";
export const POST = route(async (req) => { const b = verifyCodeSchema.parse(await req.json()); return ok(await verifyActivationCode(b.identifier, b.code)); });
