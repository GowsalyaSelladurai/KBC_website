import { cookies } from "next/headers"; import { route, ok } from "@/shared/utils/api"; import { getUser } from "@/shared/services/auth"; import { q } from "@/shared/services/db";
export const POST = route(async () => { const u = await getUser(); if (u) await q("update users set session_id=null where id=$1", [u.id]); cookies().delete("kbc"); return ok({ ok: true }); });
