import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { route, ok, HttpError } from "@/shared/utils/api";
import { q } from "@/shared/services/db";
import { createSession } from "@/shared/services/auth";
import {
  checkLockout,
  checkRateLimit,
  clearFailures,
  getClientIp,
  rateLimitHeaders,
  recordFailure,
} from "@/shared/services/rateLimit";
import { isEmail, phoneKey } from "@/shared/modules/auth";
import { enrollmentAccessState } from "@/shared/modules/enrollment";

const S = z.object({
  identifier: z.string().trim().min(3, "Enter your email or phone"),
  password: z.string().min(1, "Enter your password"),
  expectedRole: z.enum(["admin", "student"]).default("student"),
});

const LOGIN_LOCKOUT_CONFIG = {
  threshold: 5,
  windowMs: 15 * 60 * 1000,
  baseLockoutMs: 5 * 60 * 1000,
  maxLockoutMs: 15 * 60 * 1000,
};

export const POST = route(async (req) => {
  const ip = getClientIp(req);
  const ipLimit = checkRateLimit(`login:ip:${ip}`, 20, 10 * 60 * 1000);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please try again later." },
      { status: 429, headers: rateLimitHeaders(ipLimit.retryAfterSeconds) },
    );
  }

  const body = S.parse(await req.json());
  const id = body.identifier;
  const acctKey = isEmail(id)
    ? `email:${id.toLowerCase()}`
    : `phone:${phoneKey(id) || id.toLowerCase()}`;

  const acctLimit = checkRateLimit(`login:acct:${acctKey}`, 10, 10 * 60 * 1000);
  if (!acctLimit.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please try again later." },
      { status: 429, headers: rateLimitHeaders(acctLimit.retryAfterSeconds) },
    );
  }

  const failKey = `login:fail:${acctKey}`;
  const lockStatus = checkLockout(failKey);
  if (lockStatus.locked) {
    return NextResponse.json(
      { error: "Too many failed login attempts. Please try again later." },
      { status: 429, headers: rateLimitHeaders(lockStatus.retryAfterSeconds) },
    );
  }

  const cols = "id,name,role,admin_role,status,password_hash";
  const [user] = isEmail(id)
    ? await q(`select ${cols} from users where lower(email)=lower($1)`, [id])
    : phoneKey(id).length >= 8
      ? await q(
          `select ${cols} from users where phone is not null and right(regexp_replace(phone,'\\D','','g'),10)=$1`,
          [phoneKey(id)],
        )
      : [];

  // Account created by enrolment but not yet activated: only surface on student login.
  if (
    body.expectedRole === "student" &&
    user &&
    user.role === "student" &&
    user.status === "pending"
  ) {
    throw new HttpError(
      403,
      "Your account is not activated yet. Please verify your mobile number to activate it.",
      "NOT_ACTIVATED",
    );
  }

  const passwordValid =
    Boolean(user?.password_hash) &&
    (await bcrypt.compare(body.password, user.password_hash));

  if (!user || !passwordValid || user.role !== body.expectedRole) {
    const lock = recordFailure(failKey, LOGIN_LOCKOUT_CONFIG);
    if (lock.locked) {
      return NextResponse.json(
        { error: "Too many failed login attempts. Please try again later." },
        { status: 429, headers: rateLimitHeaders(lock.retryAfterSeconds) },
      );
    }
    throw new HttpError(401, "Invalid email/phone or password");
  }

  if (user.status !== "active") {
    throw new HttpError(
      403,
      "Your account access has been restricted by the administrator. Please contact the academy for assistance.",
      "ACCOUNT_BLOCKED",
    );
  }

  if (user.role === "student") {
    const access = await enrollmentAccessState(user.id);
    if (access === "pending") {
      throw new HttpError(
        403,
        "Your enrolment is awaiting payment confirmation. Please contact the academy.",
      );
    }
    if (access === "expired") {
      throw new HttpError(403, "Your course access has expired. Please re-enrol.");
    }
  }

  clearFailures(failKey);
  await createSession(user.id, user.role);
  return ok({
    role: user.role,
    name: user.name,
    ...(user.role === "admin" ? { adminRole: user.admin_role } : {}),
  });
});
