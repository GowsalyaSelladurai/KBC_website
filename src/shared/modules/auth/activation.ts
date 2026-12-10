// Authentication module — account activation: send OTP → verify OTP → set password → account becomes 'active'.
import crypto from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { pool, tx, Db } from "@/shared/services/db";
import { HttpError } from "@/shared/utils/api";
import { jwtKey } from "@/shared/services/auth";
import { findPendingStudent } from "./accounts";
import { verifyOtp } from "./otp";

const SETUP_MINUTES = 15;
export const ACTIVATION_OTP_TTL_MINUTES = 120;

async function issueWhatsappActivationOtpInTx(db: Db, userId: number) {
  const {
    rows: [u],
  } = await db.query(
    "select id, name, email, phone, role, status from users where id=$1 for update",
    [userId],
  );
  if (!u || u.role !== "student") {
    throw new HttpError(404, "Student account not found.");
  }
  if (u.status !== "pending") {
    throw new HttpError(
      409,
      "This account is already active and does not need activation.",
      "ALREADY_ACTIVE",
    );
  }

  await db.query(
    "update otp_codes set used_at = now() where user_id = $1 and purpose = 'activation' and used_at is null",
    [userId],
  );

  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not set");

  const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
  const codeHash = crypto
    .createHmac("sha256", secret)
    .update(`${userId}:activation:${code}`)
    .digest("hex");

  await db.query(
    `insert into otp_codes(user_id, purpose, channel, destination, code_hash, expires_at)
     values($1, 'activation', 'email', $2, $3, now() + make_interval(mins => $4::int))`,
    [userId, u.email, codeHash, ACTIVATION_OTP_TTL_MINUTES],
  );

  return {
    code,
    email: u.email as string,
    name: u.name as string,
    phone: (u.phone as string | null) ?? null,
    expiresInMinutes: ACTIVATION_OTP_TTL_MINUTES,
  };
}

export async function issueWhatsappActivationOtp(db: Db, userId: number) {
  if (db === pool) {
    return tx((c) => issueWhatsappActivationOtpInTx(c, userId));
  }
  return issueWhatsappActivationOtpInTx(db, userId);
}

export async function verifyActivationCode(identifier: string, code: string) {
  const u = await findPendingStudent(pool, identifier);
  if (!u) {
    throw new HttpError(
      400,
      "This verification code is no longer valid. Please contact KBC Academy for a new code.",
    );
  }
  const { otpId } = await verifyOtp(u.id, "activation", code);
  const setupToken = await new SignJWT({ purpose: "activation-setup", otp: otpId }).setSubject(String(u.id)).setProtectedHeader({ alg: "HS256" }).setExpirationTime(`${SETUP_MINUTES}m`).sign(jwtKey());
  return { setupToken };
}

/** Single-use: the verified OTP row is consumed, the password is stored (bcrypt) and the account is activated. */
export async function completeActivation(setupToken: string, password: string) {
  let uid: number, otpId: number;
  try {
    const { payload } = await jwtVerify(setupToken, jwtKey());
    if (payload.purpose !== "activation-setup") throw new Error("wrong token");
    uid = Number(payload.sub); otpId = Number(payload.otp);
  } catch { throw new HttpError(400, "Your verification has expired. Please verify your mobile number again.", "SETUP_EXPIRED"); }
  const hash = await bcrypt.hash(password, 12);
  await tx(async (c) => {
    const { rows: [o] } = await c.query(`select channel from otp_codes where id=$1 and user_id=$2 and purpose='activation' and verified_at is not null and used_at is null and verified_at>now()-make_interval(mins=>$3::int) for update`, [otpId, uid, SETUP_MINUTES]);
    if (!o) throw new HttpError(400, "Your verification has expired or was already used. Please verify again.", "SETUP_EXPIRED");
    const { rows: [u] } = await c.query(`update users set password_hash=$1,status='active',activated_at=now(),phone_verified_at=case when $2='sms' then now() else phone_verified_at end,email_verified_at=case when $2='email' then now() else email_verified_at end where id=$3 and role='student' and status='pending' returning id`, [hash, o.channel, uid]);
    if (!u) throw new HttpError(409, "This account is already activated. Please log in.", "ALREADY_ACTIVE");
    await c.query("update otp_codes set used_at=now() where user_id=$1 and purpose='activation' and used_at is null", [uid]);
  });
}
