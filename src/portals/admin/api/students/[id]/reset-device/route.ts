import { route, ok } from "@/shared/utils/api"; import { requireUser } from "@/shared/services/auth"; import { q } from "@/shared/services/db";
export const POST = route(async (_r, { params }) => { await requireUser(true); await q("update users set session_id=null where id=$1 and role='student'", [Number(params.id)]); return ok({ ok: true }); });
