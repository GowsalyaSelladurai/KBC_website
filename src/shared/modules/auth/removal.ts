// Authentication module — complete student removal + "credentials removed" detection at login.
//
// Removing a student DELETES the account (name, email, mobile, password hash, session) and every record that only
// exists for that student: enrolments (course access), video progress and OTP codes. Payment rows are financial
// records and are kept, detached from the deleted account (payments.user_id is set to NULL by its foreign key) —
// they still carry the payer details the academy needs for accounts and audits.
//
// Because the account no longer exists, the login screen could not tell "removed" from "never registered". So one
// keyed hash (HMAC-SHA256 with JWT_SECRET) per removed email / mobile is stored in `removed_credentials`; no
// readable personal data is kept there.
import crypto from "node:crypto";
import { tx, Db } from "@/shared/services/db";
import { HttpError } from "@/shared/utils/api";
import { isEmail, normalizeEmail, phoneKey } from "./contact";

export const STUDENT_REMOVED_MESSAGE = "Student credentials removed.";

const hashIdentifier = (kind: "email" | "phone", value: string) => {
  const secret = process.env.JWT_SECRET; if (!secret) throw new Error("JWT_SECRET is not set");
  return crypto.createHmac("sha256", secret).update(`removed:${kind}:${value}`).digest("hex");
};

/** Hash for whatever the person typed on the login screen (email, or mobile in any format). */
function loginIdentifierHash(identifier: string): string | null {
  const id = identifier.trim();
  if (isEmail(id)) return hashIdentifier("email", normalizeEmail(id));
  const key = phoneKey(id);
  return key.length >= 8 ? hashIdentifier("phone", key) : null;
}

/** True when this email / mobile belonged to a student the admin removed. Only call it when no live account matched. */
export async function isRemovedStudentIdentifier(db: Db, identifier: string) {
  const h = loginIdentifierHash(identifier); if (!h) return false;
  const { rows } = await db.query("select 1 from removed_credentials where identifier_hash=$1 limit 1", [h]);
  return rows.length > 0;
}

/** One transaction: either the student and everything tied to them is gone, or nothing changed. Only role='student' rows can be removed. */
export async function removeStudent(studentId: number, removedByAdminId: number) {
  if (!Number.isInteger(studentId) || studentId <= 0) throw new HttpError(404, "Student not found");
  return tx(async (c) => {
    const { rows: [s] } = await c.query("select id,name,email,phone from users where id=$1 and role='student' for update", [studentId]);
    if (!s) throw new HttpError(404, "Student not found");

    const hashes = [hashIdentifier("email", normalizeEmail(s.email))];
    if (s.phone && phoneKey(s.phone).length >= 8) hashes.push(hashIdentifier("phone", phoneKey(s.phone)));
    for (const h of hashes) {
      await c.query("insert into removed_credentials(identifier_hash,removed_by) values($1,$2) on conflict(identifier_hash) do update set removed_at=now(),removed_by=excluded.removed_by", [h, removedByAdminId]);
    }

    // Explicit deletes (the foreign keys would cascade anyway) so the result can report what was removed.
    const otpCodes = (await c.query("delete from otp_codes where user_id=$1", [s.id])).rowCount ?? 0;
    const videoProgress = (await c.query("delete from video_progress where user_id=$1", [s.id])).rowCount ?? 0;
    const enrollments = (await c.query("delete from enrollments where user_id=$1", [s.id])).rowCount ?? 0;
    const { rows: [{ n: paymentsKept }] } = await c.query("select count(*)::int as n from payments where user_id=$1", [s.id]);
    await c.query("delete from users where id=$1 and role='student'", [s.id]); // payments.user_id -> NULL via ON DELETE SET NULL

    return { id: s.id as number, name: s.name as string, removed: { enrollments, videoProgress, otpCodes }, paymentRecordsKept: paymentsKept as number };
  });
}
