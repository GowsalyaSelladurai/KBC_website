import { NextResponse } from "next/server";
import { route, ok, HttpError } from "@/shared/utils/api";
import { requireUser } from "@/shared/services/auth";
import { checkRateLimit, rateLimitHeaders } from "@/shared/services/rateLimit";
import {
  rejectEnrollmentRequest,
  rejectRequestSchema,
} from "@/shared/modules/enrollment";

export const POST = route(async (req, { params }) => {
  const admin = await requireUser(true);
  const requestId = Number(params.id);
  if (!Number.isInteger(requestId) || requestId <= 0) {
    throw new HttpError(400, "Invalid enrollment request ID.");
  }

  const limit = checkRateLimit(`admin-enroll-reject:${admin.id}`, 30, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Try again in ${limit.retryAfterSeconds} seconds.`, code: "RATE_LIMITED" },
      { status: 429, headers: rateLimitHeaders(limit.retryAfterSeconds) },
    );
  }

  const body = rejectRequestSchema.parse(await req.json().catch(() => ({})));
  await rejectEnrollmentRequest({
    requestId,
    adminId: Number(admin.id),
    reason: body.reason,
  });

  return ok({ ok: true });
});
