import { NextResponse } from "next/server";
import { route, ok, HttpError } from "@/shared/utils/api";
import { getCanonicalAppOrigin } from "@/shared/utils/appOrigin";
import { requireUser } from "@/shared/services/auth";
import { checkRateLimit, rateLimitHeaders } from "@/shared/services/rateLimit";
import { regenerateWhatsappActivationOtp } from "@/shared/modules/enrollment";

export const POST = route(async (_req, { params }) => {
  const admin = await requireUser(true);
  const requestId = Number(params.id);
  if (!Number.isInteger(requestId) || requestId <= 0) {
    throw new HttpError(400, "Invalid enrollment request ID.");
  }

  const perReqLimit = checkRateLimit(
    `admin-otp-regen:${admin.id}:${requestId}`,
    10,
    10 * 60 * 1000,
  );
  if (!perReqLimit.allowed) {
    return NextResponse.json(
      {
        error: `Too many OTP regeneration attempts. Try again in ${perReqLimit.retryAfterSeconds} seconds.`,
        code: "RATE_LIMITED",
      },
      { status: 429, headers: rateLimitHeaders(perReqLimit.retryAfterSeconds) },
    );
  }

  const perAdminLimit = checkRateLimit(
    `admin-otp-regen-admin:${admin.id}`,
    30,
    10 * 60 * 1000,
  );
  if (!perAdminLimit.allowed) {
    return NextResponse.json(
      {
        error: `Too many OTP regeneration attempts. Try again in ${perAdminLimit.retryAfterSeconds} seconds.`,
        code: "RATE_LIMITED",
      },
      { status: 429, headers: rateLimitHeaders(perAdminLimit.retryAfterSeconds) },
    );
  }

  const activationPageUrl = `${getCanonicalAppOrigin(_req)}/activate`;
  return ok(await regenerateWhatsappActivationOtp(requestId, activationPageUrl));
});
