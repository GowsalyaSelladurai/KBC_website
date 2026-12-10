import { NextResponse } from "next/server";
import { route, ok } from "@/shared/utils/api";
import { positiveIntIdSchema } from "@/shared/utils/params";
import { requireUser } from "@/shared/services/auth";
import { q } from "@/shared/services/db";
import { checkRateLimit, rateLimitHeaders } from "@/shared/services/rateLimit";

const studentIdSchema = positiveIntIdSchema("student ID");

export const POST = route(async (_r, { params }) => {
  const admin = await requireUser(true);
  const limit = checkRateLimit(`admin-reset-device:${admin.id}`, 30, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Try again in ${limit.retryAfterSeconds} seconds.`, code: "RATE_LIMITED" },
      { status: 429, headers: rateLimitHeaders(limit.retryAfterSeconds) },
    );
  }
  const studentId = studentIdSchema.parse(params.id);
  await q("update users set session_id=null where id=$1 and role='student'", [studentId]);
  return ok({ ok: true });
});
