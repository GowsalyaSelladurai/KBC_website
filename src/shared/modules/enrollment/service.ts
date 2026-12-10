// Enrollment module — enrollment records (one row per student+course), staff enrollment, and access checks.
// Accounts are never created here directly: everything goes through the Authentication module's public API.
import { q, tx, Db } from "@/shared/services/db";
import { HttpError } from "@/shared/utils/api";
import { resolveStudentAccount } from "@/shared/modules/auth";

type Contact = { name: string; email: string; phone: string };

async function loadCourse(db: Db, id: number) {
  const { rows: [c] } = await db.query("select id,name,duration_days,price::float as price from courses where id=$1 and active", [id]);
  if (!c) throw new HttpError(404, "Course not found");
  return c;
}

/** Adds or renews ONE enrollment row. Other courses of the same student are never touched. */
async function upsertEnrollment(c: Db, p: { userId: number; course: any; source: "online" | "staff"; paymentStatus: "paid" | "pending"; paymentId: number | null; paymentRef: string | null }) {
  const { rows: [e] } = await c.query(`insert into enrollments(user_id,course_id,source,payment_status,payment_ref,payment_id,enrolled_at,expires_at,updated_at)
    values($1,$2,$3,$4::payment_status,$5,$6,now(),case when $4::payment_status='paid' then now()+make_interval(days=>$7::int) else now() end,now())
    on conflict(user_id,course_id) do update set
      source=excluded.source, payment_ref=excluded.payment_ref, payment_id=excluded.payment_id,
      payment_status=case when enrollments.payment_status='paid' then 'paid' else excluded.payment_status end,
      enrolled_at=case when enrollments.payment_status='paid' and enrollments.expires_at>now() then enrollments.enrolled_at else now() end,
      expires_at=case when enrollments.payment_status='paid' and enrollments.expires_at>now() then enrollments.expires_at+make_interval(days=>$7::int) else excluded.expires_at end,
      updated_at=now()
    returning id,payment_status,expires_at`, [p.userId, p.course.id, p.source, p.paymentStatus, p.paymentRef, p.paymentId, p.course.duration_days]);
  return e;
}

// ───────────── Admin enrolment (staff) ─────────────

export async function enrollByStaff(i: Contact & { courseId: number; paymentStatus: "paid" | "pending"; reference?: string }) {
  const out = await tx(async (c) => {
    const course = await loadCourse(c, i.courseId);
    const { user, created } = await resolveStudentAccount(c, i);
    const { rows: [ex] } = await c.query("select id,payment_status,(expires_at>now()) as active from enrollments where user_id=$1 and course_id=$2 for update", [user.id, course.id]);
    if (ex?.payment_status === "paid" && ex.active) throw new HttpError(409, "This student already has active access to this course.");
    if (ex?.payment_status === "pending") {
      if (i.paymentStatus === "pending") throw new HttpError(409, "This student already has an enrolment for this course that is awaiting payment.");
      await markPaid(c, ex.id, i.reference);
      return { user, created, enrollmentId: ex.id as number, paymentStatus: "paid" };
    }
    const paid = i.paymentStatus === "paid";
    const { rows: [pay] } = await c.query(`insert into payments(user_id,course_id,payer_name,payer_email,payer_phone,amount,provider,status,source,reference,paid_at,fulfilled_at,account_created) values($1,$2,$3,$4,$5,$6,'offline',$7,'staff',$8,$9,$9,$10) returning id`,
      [user.id, course.id, i.name, i.email, i.phone, course.price, paid ? "paid" : "created", i.reference || null, paid ? new Date() : null, created]);
    const enr = await upsertEnrollment(c, { userId: user.id, course, source: "staff", paymentStatus: i.paymentStatus, paymentId: pay.id, paymentRef: i.reference || null });
    return { user, created, enrollmentId: enr.id as number, paymentStatus: enr.payment_status as string };
  });
  return { created: out.created, enrollmentId: out.enrollmentId, paymentStatus: out.paymentStatus, account: { name: out.user.name, status: out.user.status }, activation: null };
}

async function markPaid(c: Db, enrollmentId: number, reference?: string) {
  const { rows: [e] } = await c.query("select e.id,e.user_id,e.course_id,e.payment_id,e.payment_status,c.duration_days,c.price::float as price,u.name,u.email,u.phone from enrollments e join courses c on c.id=e.course_id join users u on u.id=e.user_id where e.id=$1 for update of e", [enrollmentId]);
  if (!e) throw new HttpError(404, "Enrollment not found");
  if (e.payment_status === "paid") throw new HttpError(409, "This enrollment is already paid.");
  await c.query("update enrollments set payment_status='paid',enrolled_at=now(),expires_at=now()+make_interval(days=>$2::int),payment_ref=coalesce($3,payment_ref) where id=$1", [e.id, e.duration_days, reference || null]);
  const upd = e.payment_id ? (await c.query("update payments set status='paid',paid_at=now(),fulfilled_at=now(),reference=coalesce($2,reference) where id=$1 returning id", [e.payment_id, reference || null])).rows : [];
  if (!upd.length) {
    const { rows: [pay] } = await c.query(`insert into payments(user_id,course_id,payer_name,payer_email,payer_phone,amount,provider,status,source,reference,paid_at,fulfilled_at) values($1,$2,$3,$4,$5,$6,'offline','paid','staff',$7,now(),now()) returning id`, [e.user_id, e.course_id, e.name, e.email, e.phone || "", e.price, reference || null]);
    await c.query("update enrollments set payment_id=$2 where id=$1", [e.id, pay.id]);
  }
}
export const markEnrollmentPaid = (enrollmentId: number, reference?: string) => tx((c) => markPaid(c, enrollmentId, reference));

// ───────────── Access checks shared with login ─────────────

/** 'ok' = at least one paid, unexpired enrolment · 'pending' = only awaiting payment · 'expired' = nothing usable. */
export async function enrollmentAccessState(userId: number): Promise<"ok" | "pending" | "expired"> {
  const rows = await q("select payment_status,(expires_at>now()) as active from enrollments where user_id=$1", [userId]);
  if (rows.some((r) => r.payment_status === "paid" && r.active)) return "ok";
  return rows.some((r) => r.payment_status === "pending") ? "pending" : "expired";
}
