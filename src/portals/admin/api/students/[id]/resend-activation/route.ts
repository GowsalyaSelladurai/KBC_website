import { NextResponse } from "next/server";
import { HttpError, ok, route } from "@/shared/utils/api";
import { getCanonicalAppOrigin } from "@/shared/utils/appOrigin";
import { requireUser } from "@/shared/services/auth";
import { tx } from "@/shared/services/db";
import { checkRateLimit, rateLimitHeaders } from "@/shared/services/rateLimit";
import {
  issueWhatsappActivationOtp,
  maskEmail,
  maskPhone,
} from "@/shared/modules/auth";
import { buildActivationOtpWhatsappUrl } from "@/shared/modules/enrollment/whatsapp";

export const POST = route(async (req, { params }) => {
  const admin = await requireUser(true);
  const userId = Number(params.id);
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new HttpError(400, "Invalid student ID.");
  }

  const perStudentLimit = checkRateLimit(
    `admin-otp-resend:${admin.id}:${userId}`,
    10,
    10 * 60 * 1000,
  );
  if (!perStudentLimit.allowed) {
    return NextResponse.json(
      {
        error: `Too many OTP resend attempts. Try again in ${perStudentLimit.retryAfterSeconds} seconds.`,
        code: "RATE_LIMITED",
      },
      { status: 429, headers: rateLimitHeaders(perStudentLimit.retryAfterSeconds) },
    );
  }

  const perAdminLimit = checkRateLimit(
    `admin-otp-resend-admin:${admin.id}`,
    30,
    10 * 60 * 1000,
  );
  if (!perAdminLimit.allowed) {
    return NextResponse.json(
      {
        error: `Too many OTP resend attempts. Try again in ${perAdminLimit.retryAfterSeconds} seconds.`,
        code: "RATE_LIMITED",
      },
      { status: 429, headers: rateLimitHeaders(perAdminLimit.retryAfterSeconds) },
    );
  }

  const activationPageUrl = `${getCanonicalAppOrigin(req)}/activate`;

  const result = await tx(async (c) => {
    const {
      rows: [priorOtp],
    } = await c.query(
      "select exists(select 1 from otp_codes where user_id = $1 and purpose = 'activation') as had_otp",
      [userId],
    );
    const isRegenerated = Boolean(priorOtp?.had_otp);

    const issued = await issueWhatsappActivationOtp(c, userId);
    const otpWhatsappUrl = buildActivationOtpWhatsappUrl({
      studentPhone: issued.phone,
      studentName: issued.name,
      studentEmail: issued.email,
      referenceCode: `STU-${userId}`,
      otp: issued.code,
      activationPageUrl,
      expiresInMinutes: issued.expiresInMinutes,
      isRegenerated,
    });

    return {
      ok: true,
      otpWhatsappUrl,
      expiresInMinutes: issued.expiresInMinutes,
      isRegenerated,
      destination: issued.phone
        ? maskPhone(issued.phone)
        : maskEmail(issued.email),
    };
  });

  return ok(result);
});
