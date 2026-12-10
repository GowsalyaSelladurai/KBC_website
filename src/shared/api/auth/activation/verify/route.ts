import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { HttpError, ok } from "@/shared/utils/api";
import {
  checkRateLimit,
  getClientIp,
  rateLimitHeaders,
} from "@/shared/services/rateLimit";
import {
  isEmail,
  phoneKey,
  verifyCodeSchema,
  verifyActivationCode,
} from "@/shared/modules/auth";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`act-otp-verify:${ip}`, 15, 10 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Too many verification attempts. Try again in ${limit.retryAfterSeconds} seconds.`,
        },
        { status: 429, headers: rateLimitHeaders(limit.retryAfterSeconds) },
      );
    }

    const b = verifyCodeSchema.parse(await req.json());
    const acctKey = isEmail(b.identifier)
      ? `email:${b.identifier.toLowerCase()}`
      : `phone:${phoneKey(b.identifier) || b.identifier.toLowerCase()}`;
    const acctLimit = checkRateLimit(
      `act-otp-verify-id:${acctKey}`,
      10,
      10 * 60 * 1000,
    );
    if (!acctLimit.allowed) {
      return NextResponse.json(
        {
          error: `Too many verification attempts. Try again in ${acctLimit.retryAfterSeconds} seconds.`,
        },
        { status: 429, headers: rateLimitHeaders(acctLimit.retryAfterSeconds) },
      );
    }

    return ok(await verifyActivationCode(b.identifier, b.code));
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message || "Invalid verification input." },
        { status: 400 },
      );
    }
    if (err instanceof HttpError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Activation OTP verify error:", err);
    return NextResponse.json(
      { error: "Unable to verify activation code." },
      { status: 500 },
    );
  }
}
