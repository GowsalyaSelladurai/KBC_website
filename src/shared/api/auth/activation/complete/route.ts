import { NextResponse } from "next/server";
import { route, ok } from "@/shared/utils/api";
import {
  checkRateLimit,
  getClientIp,
  rateLimitHeaders,
} from "@/shared/services/rateLimit";
import { completeSchema, completeActivation } from "@/shared/modules/auth";

export const POST = route(async (req) => {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`act-otp-complete:${ip}`, 10, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Too many attempts. Try again in ${limit.retryAfterSeconds} seconds.`,
        code: "RATE_LIMITED",
      },
      { status: 429, headers: rateLimitHeaders(limit.retryAfterSeconds) },
    );
  }

  const b = completeSchema.parse(await req.json());
  await completeActivation(b.setupToken, b.password);
  return ok({ ok: true });
});
