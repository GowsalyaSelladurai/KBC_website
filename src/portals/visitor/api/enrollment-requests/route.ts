import { NextResponse } from "next/server";
import { route, ok } from "@/shared/utils/api";
import {
  checkRateLimit,
  getClientIp,
  rateLimitHeaders,
} from "@/shared/services/rateLimit";
import {
  createEnrollmentRequest,
  enrollmentRequestSchema,
} from "@/shared/modules/enrollment";

export const POST = route(async (req) => {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`enroll-req:${ip}`, 10, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Too many enrollment requests. Please try again in ${limit.retryAfterSeconds} seconds.`,
        code: "RATE_LIMITED",
      },
      { status: 429, headers: rateLimitHeaders(limit.retryAfterSeconds) },
    );
  }

  const parsed = enrollmentRequestSchema.parse(await req.json());
  const result = await createEnrollmentRequest(
    parsed as Parameters<typeof createEnrollmentRequest>[0],
  );
  return ok(result, 201);
});
