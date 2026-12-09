import { route, ok } from "@/shared/utils/api"; import { requireUser } from "@/shared/services/auth"; import { sendActivationForUser } from "@/shared/modules/auth";
export const POST = route(async (req, { params }) => { await requireUser(true); return ok(await sendActivationForUser(Number(params.id))); });
