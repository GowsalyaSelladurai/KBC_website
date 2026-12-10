import { NextResponse } from "next/server";
import { z } from "zod";
import { route, ok } from "@/shared/utils/api";
import { positiveIntIdSchema } from "@/shared/utils/params";
import { requireUser } from "@/shared/services/auth";
import { checkRateLimit, rateLimitHeaders } from "@/shared/services/rateLimit";
import { markEnrollmentPaid } from "@/shared/modules/enrollment";

const enrollmentIdSchema = positiveIntIdSchema("enrollment ID");
const S = z.object({ reference: z.string().trim().max(100).optional() });

export const POST = route(async (req, { params }) => {
  const admin = await requireUser(true);
  const limit = checkRateLimit(`admin-mark-paid:${admin.id}`, 30, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Try again in ${limit.retryAfterSeconds} seconds.`, code: "RATE_LIMITED" },
      { status: 429, headers: rateLimitHeaders(limit.retryAfterSeconds) },
    );
  }
  const enrollmentId = enrollmentIdSchema.parse(params.id);
  const b = S.parse(await req.json().catch(() => ({})));
  await markEnrollmentPaid(enrollmentId, b.reference);
  return ok({ ok: true });
});
