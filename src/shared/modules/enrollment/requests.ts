import { pool, tx, Db } from "@/shared/services/db";
import { HttpError } from "@/shared/utils/api";
import {
  findStudentForContact,
  issueWhatsappActivationOtp,
  normalizeEmail,
  normalizePhone,
  phoneKey,
  resolveStudentAccount,
} from "@/shared/modules/auth";
import { getAcademyEnrollmentConfig } from "./settings";
import {
  buildActivationOtpWhatsappUrl,
  buildEnrollmentWhatsappMessage,
  buildWhatsappClickToChatUrl,
  generateEnrollmentReference,
} from "./whatsapp";

export type CreateEnrollmentRequestInput = {
  name: string;
  email: string;
  phone: string;
  courseIds: number[];
};

export async function createEnrollmentRequest(
  input: CreateEnrollmentRequestInput,
) {
  if (!Array.isArray(input.courseIds) || input.courseIds.length === 0) {
    throw new HttpError(400, "Select at least one course.", "COURSE_REQUIRED");
  }

  const seen = new Set<number>();
  for (const id of input.courseIds) {
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, "Invalid course selection.", "INVALID_COURSES");
    }
    if (seen.has(id)) {
      throw new HttpError(
        400,
        "Duplicate courses are not allowed in a single request.",
        "DUPLICATE_COURSES",
      );
    }
    seen.add(id);
  }

  const uniqueCourseIds = Array.from(seen);
  const { rows: dbCourses } = await pool.query(
    `select id, name, course_code, duration_days, price::float as price
     from courses
     where id = any($1::int[]) and status = 'published' and active = true`,
    [uniqueCourseIds],
  );

  if (dbCourses.length !== uniqueCourseIds.length) {
    throw new HttpError(
      400,
      "One or more selected courses are unavailable for enrollment.",
      "INVALID_COURSES",
    );
  }

  const courseById = new Map<number, any>(dbCourses.map((c) => [c.id, c]));
  const orderedCourses = uniqueCourseIds.map((id) => courseById.get(id));
  const totalAmount = orderedCourses.reduce(
    (sum, c) => sum + Number(c.price),
    0,
  );

  const normalizedEmail = normalizeEmail(input.email);
  const normalizedPhone = normalizePhone(input.phone);
  const studentPhoneKey = phoneKey(input.phone);

  let matchedUserId: number | null = null;
  try {
    const existing = await findStudentForContact(
      pool,
      normalizedEmail,
      normalizedPhone,
    );
    matchedUserId = existing?.id ?? null;
  } catch (err) {
    // Preserve conflict/disabled errors if clearly conflicting, or defer to admin resolution.
    if (
      err instanceof HttpError &&
      (err.code === "ACCOUNT_CONFLICT" || err.code === "ACCOUNT_DISABLED")
    ) {
      throw err;
    }
  }

  const created = await tx(async (c) => {
    const lockKeys = [`er-email:${normalizedEmail}`];
    if (studentPhoneKey.length >= 8) {
      lockKeys.push(`er-phone:${studentPhoneKey}`);
    }
    lockKeys.sort();
    for (const key of lockKeys) {
      await c.query("select pg_advisory_xact_lock(hashtext($1))", [key]);
    }

    const {
      rows: [duplicatePending],
    } = await c.query(
      `select
         r.reference_code,
         i.course_id,
         i.course_title
       from enrollment_requests r
       join enrollment_request_items i on i.request_id = r.id
       where r.status = 'pending'
         and (
           lower(r.student_email) = $1
           or (
             $2 <> ''
             and r.student_phone is not null
             and r.student_phone <> ''
             and right(regexp_replace(r.student_phone, '\\D', '', 'g'), 10) = $2
           )
         )
         and i.course_id = any($3::int[])
       order by r.created_at desc, i.id asc
       limit 1`,
      [normalizedEmail, studentPhoneKey, uniqueCourseIds],
    );

    if (duplicatePending) {
      throw new HttpError(
        409,
        `You already have a pending enrollment request (${duplicatePending.reference_code}) for "${duplicatePending.course_title}".`,
        "DUPLICATE_PENDING_COURSE",
      );
    }

    let requestRow: any = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const refCode = generateEnrollmentReference();
      const { rows } = await c.query(
        `insert into enrollment_requests(
           reference_code, student_name, student_email, student_phone,
           matched_user_id, status, total_amount, whatsapp_sent_at, updated_at
         )
         values($1, $2, $3, $4, $5, 'pending', $6, now(), now())
         on conflict(reference_code) do nothing
         returning id, reference_code, student_name, student_email, student_phone, status, total_amount::float as total_amount, created_at`,
        [
          refCode,
          input.name.trim(),
          normalizedEmail,
          normalizedPhone,
          matchedUserId,
          totalAmount,
        ],
      );
      if (rows[0]) {
        requestRow = rows[0];
        break;
      }
    }

    if (!requestRow) {
      throw new HttpError(
        500,
        "Could not generate a unique enrollment reference. Please try again.",
      );
    }

    const items: any[] = [];
    for (const course of orderedCourses) {
      const {
        rows: [item],
      } = await c.query(
        `insert into enrollment_request_items(
           request_id, course_id, course_title, course_code, duration_days, price
         )
         values($1, $2, $3, $4, $5, $6)
         returning id, course_id, course_title, course_code, duration_days, price::float as price`,
        [
          requestRow.id,
          course.id,
          course.name,
          course.course_code ?? null,
          course.duration_days,
          course.price,
        ],
      );
      items.push(item);
    }

    return { requestRow, items };
  });

  const config = await getAcademyEnrollmentConfig();
  const whatsappMessage = buildEnrollmentWhatsappMessage({
    referenceCode: created.requestRow.reference_code,
    studentName: created.requestRow.student_name,
    studentPhone: created.requestRow.student_phone,
    studentEmail: created.requestRow.student_email,
    courses: created.items.map((item) => ({
      title: item.course_title,
      courseCode: item.course_code,
      durationDays: item.duration_days,
      price: item.price,
    })),
    totalAmount: created.requestRow.total_amount,
  });

  const whatsappUrl = buildWhatsappClickToChatUrl(
    config.whatsappNumber,
    whatsappMessage,
  );

  return {
    request: {
      id: created.requestRow.id as number,
      referenceCode: created.requestRow.reference_code as string,
      studentName: created.requestRow.student_name as string,
      studentEmail: created.requestRow.student_email as string,
      studentPhone: created.requestRow.student_phone as string,
      status: created.requestRow.status as string,
      totalAmount: Number(created.requestRow.total_amount),
      createdAt: created.requestRow.created_at as Date,
    },
    items: created.items.map((item) => ({
      id: item.id as number,
      courseId: item.course_id as number,
      courseTitle: item.course_title as string,
      courseCode: (item.course_code as string | null) ?? null,
      durationDays: Number(item.duration_days),
      price: Number(item.price),
    })),
    whatsappMessage,
    whatsappUrl,
    whatsappConfigured: Boolean(whatsappUrl),
  };
}

async function upsertPaidCourseEnrollmentSafe(
  c: Db,
  params: {
    userId: number;
    courseId: number;
    durationDays: number;
    paymentId: number;
    paymentRef: string | null;
  },
): Promise<{
  courseId: number;
  enrollmentId: number;
  action: "created" | "renewed" | "skipped_active";
  expiresAt: Date;
}> {
  const {
    rows: [existing],
  } = await c.query(
    `select id, payment_status, expires_at, (expires_at > now()) as is_active
     from enrollments
     where user_id = $1 and course_id = $2
     for update`,
    [params.userId, params.courseId],
  );

  if (existing && existing.payment_status === "paid" && existing.is_active) {
    return {
      courseId: params.courseId,
      enrollmentId: existing.id as number,
      action: "skipped_active",
      expiresAt: existing.expires_at as Date,
    };
  }

  if (existing) {
    const {
      rows: [updated],
    } = await c.query(
      `update enrollments
       set source = 'staff',
           payment_status = 'paid',
           payment_ref = $2,
           payment_id = $3,
           enrolled_at = now(),
           expires_at = now() + make_interval(days => $4::int),
           updated_at = now()
       where id = $1
       returning id, expires_at`,
      [existing.id, params.paymentRef, params.paymentId, params.durationDays],
    );

    return {
      courseId: params.courseId,
      enrollmentId: updated.id as number,
      action: "renewed",
      expiresAt: updated.expires_at as Date,
    };
  }

  const {
    rows: [inserted],
  } = await c.query(
    `insert into enrollments(
       user_id, course_id, source, payment_status, payment_ref, payment_id, enrolled_at, expires_at, updated_at
     )
     values($1, $2, 'staff', 'paid', $3, $4, now(), now() + make_interval(days => $5::int), now())
     returning id, expires_at`,
    [
      params.userId,
      params.courseId,
      params.paymentRef,
      params.paymentId,
      params.durationDays,
    ],
  );

  return {
    courseId: params.courseId,
    enrollmentId: inserted.id as number,
    action: "created",
    expiresAt: inserted.expires_at as Date,
  };
}

export async function confirmPaymentAndApproveRequest(params: {
  requestId: number;
  adminId: number;
  confirmed: boolean;
  receivedAmount: number;
  transactionRef?: string | null;
  notes?: string | null;
  activationPageUrl: string;
}) {
  if (params.confirmed !== true) {
    throw new HttpError(
      400,
      "Please confirm that payment was independently received before enabling courses.",
      "CONFIRMATION_REQUIRED",
    );
  }

  if (!Number.isFinite(params.receivedAmount) || params.receivedAmount < 0) {
    throw new HttpError(400, "Enter a valid received amount.", "INVALID_AMOUNT");
  }

  const normalizedRef = params.transactionRef?.trim() || null;

  return tx(async (c) => {
    const {
      rows: [reqRow],
    } = await c.query(
      `select id, reference_code, student_name, student_email, student_phone, status, total_amount::float as total_amount
       from enrollment_requests
       where id = $1
       for update`,
      [params.requestId],
    );

    if (!reqRow) {
      throw new HttpError(404, "Enrollment request not found.");
    }
    if (reqRow.status === "approved") {
      throw new HttpError(
        409,
        "This enrollment request has already been approved.",
        "ALREADY_APPROVED",
      );
    }
    if (reqRow.status === "rejected") {
      throw new HttpError(
        409,
        "Rejected requests cannot be approved.",
        "REQUEST_REJECTED",
      );
    }

    const expectedPaise = Math.round(Number(reqRow.total_amount) * 100);
    const receivedPaise = Math.round(Number(params.receivedAmount) * 100);
    if (expectedPaise !== receivedPaise) {
      throw new HttpError(
        400,
        `Received amount (₹${Number(params.receivedAmount).toLocaleString("en-IN")}) does not match the request total (₹${Number(reqRow.total_amount).toLocaleString("en-IN")}). Please review before confirming.`,
        "AMOUNT_MISMATCH",
      );
    }

    if (normalizedRef) {
      const {
        rows: [existingRef],
      } = await c.query(
        `select id, request_id
         from payment_verifications
         where lower(transaction_ref) = lower($1) and status = 'verified'
         limit 1`,
        [normalizedRef],
      );
      if (existingRef) {
        throw new HttpError(
          409,
          "This UTR / transaction reference has already been recorded for another enrollment payment.",
          "DUPLICATE_TRANSACTION_REF",
        );
      }
    }

    const { rows: items } = await c.query(
      `select i.id, i.course_id, i.course_title, c.duration_days, c.status as course_status, c.active as course_active
       from enrollment_request_items i
       join courses c on c.id = i.course_id
       where i.request_id = $1
       order by i.id asc`,
      [params.requestId],
    );

    if (items.length === 0) {
      throw new HttpError(400, "No courses found on this enrollment request.");
    }

    const inactiveCourse = items.find(
      (item) => item.course_status !== "published" || !item.course_active,
    );
    if (inactiveCourse) {
      throw new HttpError(
        409,
        `Course "${inactiveCourse.course_title}" is no longer published or active.`,
        "COURSE_UNAVAILABLE",
      );
    }

    await c.query("select pg_advisory_xact_lock(hashtext($1))", [
      String(reqRow.student_email).toLowerCase(),
    ]);

    const { user, created } = await resolveStudentAccount(c, {
      name: reqRow.student_name,
      email: reqRow.student_email,
      phone: reqRow.student_phone,
    });

    const {
      rows: [paymentRow],
    } = await c.query(
      `insert into payments(
         user_id, course_id, payer_name, payer_email, payer_phone,
         amount, currency, provider, status, source, reference, account_created, paid_at, fulfilled_at
       )
       values($1, $2, $3, $4, $5, $6, 'INR', 'offline', 'paid', 'staff', $7, $8, now(), now())
       returning id`,
      [
        user.id,
        items.length === 1 ? items[0].course_id : null,
        reqRow.student_name,
        reqRow.student_email,
        reqRow.student_phone,
        params.receivedAmount,
        normalizedRef,
        created,
      ],
    );

    try {
      await c.query(
        `insert into payment_verifications(
           request_id, payment_id, provider, transaction_ref, verified_amount, status, notes, verified_by_id, verified_at, updated_at
         )
         values($1, $2, 'offline', $3, $4, 'verified', $5, $6, now(), now())`,
        [
          params.requestId,
          paymentRow.id,
          normalizedRef,
          params.receivedAmount,
          params.notes?.trim() || null,
          params.adminId,
        ],
      );
    } catch (err: any) {
      if (err?.code === "23505") {
        throw new HttpError(
          409,
          "This UTR / transaction reference has already been recorded for another enrollment payment.",
          "DUPLICATE_TRANSACTION_REF",
        );
      }
      throw err;
    }

    const enrollmentResults = [];
    for (const item of items) {
      const res = await upsertPaidCourseEnrollmentSafe(c, {
        userId: user.id,
        courseId: item.course_id,
        durationDays: item.duration_days,
        paymentId: paymentRow.id,
        paymentRef: normalizedRef,
      });
      enrollmentResults.push({
        ...res,
        courseTitle: item.course_title as string,
      });
    }

    let otpWhatsappUrl: string | null = null;
    if (user.status === "pending") {
      const issued = await issueWhatsappActivationOtp(c, user.id);
      otpWhatsappUrl = buildActivationOtpWhatsappUrl({
        studentPhone: issued.phone || reqRow.student_phone,
        studentName: issued.name || reqRow.student_name,
        studentEmail: issued.email,
        referenceCode: reqRow.reference_code as string,
        otp: issued.code,
        activationPageUrl: params.activationPageUrl,
        expiresInMinutes: issued.expiresInMinutes,
        isRegenerated: false,
      });
    }

    await c.query(
      `update enrollment_requests
       set status = 'approved',
           matched_user_id = $2,
           payment_id = $3,
           approved_by_id = $4,
           approved_at = now(),
           updated_at = now()
       where id = $1`,
      [params.requestId, user.id, paymentRow.id, params.adminId],
    );

    return {
      requestId: params.requestId,
      referenceCode: reqRow.reference_code as string,
      account: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        status: user.status,
        created,
      },
      paymentId: paymentRow.id as number,
      enrollments: enrollmentResults,
      otpWhatsappUrl,
    };
  });
}

export async function regenerateWhatsappActivationOtp(
  requestId: number,
  activationPageUrl: string,
) {
  return tx(async (c) => {
    const {
      rows: [row],
    } = await c.query(
      `select id, reference_code, student_name, student_phone, status, matched_user_id
       from enrollment_requests
       where id = $1
       for update`,
      [requestId],
    );

    if (!row) {
      throw new HttpError(404, "Enrollment request not found.");
    }
    if (row.status !== "approved" || !row.matched_user_id) {
      throw new HttpError(
        409,
        "Activation OTPs can only be generated for approved requests.",
      );
    }

    const {
      rows: [priorOtp],
    } = await c.query(
      "select exists(select 1 from otp_codes where user_id = $1 and purpose = 'activation') as had_otp",
      [Number(row.matched_user_id)],
    );
    const isRegenerated = Boolean(priorOtp?.had_otp);

    const issued = await issueWhatsappActivationOtp(
      c,
      Number(row.matched_user_id),
    );
    const otpWhatsappUrl = buildActivationOtpWhatsappUrl({
      studentPhone: issued.phone || row.student_phone,
      studentName: issued.name || row.student_name,
      studentEmail: issued.email,
      referenceCode: row.reference_code as string,
      otp: issued.code,
      activationPageUrl,
      expiresInMinutes: issued.expiresInMinutes,
      isRegenerated,
    });

    return {
      referenceCode: row.reference_code as string,
      otpWhatsappUrl,
      expiresInMinutes: issued.expiresInMinutes,
      isRegenerated,
    };
  });
}

export async function rejectEnrollmentRequest(params: {
  requestId: number;
  adminId: number;
  reason?: string | null;
}) {
  return tx(async (c) => {
    const {
      rows: [reqRow],
    } = await c.query(
      "select id, status from enrollment_requests where id = $1 for update",
      [params.requestId],
    );

    if (!reqRow) {
      throw new HttpError(404, "Enrollment request not found.");
    }
    if (reqRow.status === "approved") {
      throw new HttpError(
        409,
        "Approved requests cannot be rejected.",
        "ALREADY_APPROVED",
      );
    }

    await c.query(
      `update enrollment_requests
       set status = 'rejected',
           rejected_by_id = $2,
           rejected_at = now(),
           rejection_reason = $3,
           updated_at = now()
       where id = $1`,
      [params.requestId, params.adminId, params.reason?.trim() || null],
    );

    return { ok: true };
  });
}

export type AdminEnrollmentRequestsQuery = {
  page?: number;
  pageSize?: number;
  status?: string;
  search?: string;
};

export type AdminEnrollmentRequestsPage = {
  requests: any[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    hasPrev: boolean;
    hasNext: boolean;
  };
  stats: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
  };
};

export async function listEnrollmentRequestsForAdmin(
  options: AdminEnrollmentRequestsQuery = {},
): Promise<AdminEnrollmentRequestsPage> {
  const rawPage = Number(options.page);
  const rawPageSize = Number(options.pageSize);
  const requestedPage =
    Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const pageSize =
    Number.isFinite(rawPageSize) && rawPageSize >= 1
      ? Math.min(100, Math.floor(rawPageSize))
      : 20;

  const statusFilter =
    options.status === "pending" ||
    options.status === "approved" ||
    options.status === "rejected"
      ? options.status
      : "all";
  const search = typeof options.search === "string" ? options.search.trim() : "";

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (statusFilter !== "all") {
    params.push(statusFilter);
    conditions.push(`r.status::text = $${params.length}`);
  }

  if (search.length > 0) {
    params.push(`%${search}%`);
    const p = `$${params.length}`;
    const digitsOnly = search.replace(/\D/g, "");
    let phoneClause = `r.student_phone ilike ${p}`;
    if (digitsOnly.length >= 3) {
      params.push(`%${digitsOnly}%`);
      const dp = `$${params.length}`;
      phoneClause = `(${phoneClause} or regexp_replace(r.student_phone, '\\D', '', 'g') like ${dp})`;
    }
    conditions.push(
      `(
        r.reference_code ilike ${p}
        or r.student_name ilike ${p}
        or r.student_email ilike ${p}
        or ${phoneClause}
        or exists (
          select 1
          from enrollment_request_items eri
          left join courses c on c.id = eri.course_id
          where eri.request_id = r.id
            and (
              eri.course_title ilike ${p}
              or coalesce(eri.course_code, '') ilike ${p}
              or coalesce(c.name, '') ilike ${p}
              or coalesce(c.course_code, '') ilike ${p}
            )
        )
      )`,
    );
  }

  const whereClause = conditions.length
    ? `where ${conditions.join(" and ")}`
    : "";

  const [statsRes, countRes] = await Promise.all([
    pool.query(`
      select
        count(*)::int as total,
        count(*) filter (where status::text = 'pending')::int as pending,
        count(*) filter (where status::text = 'approved')::int as approved,
        count(*) filter (where status::text = 'rejected')::int as rejected
      from enrollment_requests
    `),
    pool.query(
      `select count(*)::int as total from enrollment_requests r ${whereClause}`,
      params,
    ),
  ]);

  const statsRow = statsRes.rows[0] ?? {
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  };
  const total = Number(countRes.rows[0]?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(requestedPage, totalPages);
  const offset = (safePage - 1) * pageSize;

  const limitParamIdx = params.length + 1;
  const offsetParamIdx = params.length + 2;

  const { rows } = await pool.query(
    `
    select
      r.id,
      r.reference_code,
      r.student_name,
      r.student_email,
      r.student_phone,
      r.matched_user_id,
      u.id as resolved_user_id,
      r.status,
      r.total_amount::float as total_amount,
      r.created_at,
      r.approved_at,
      r.rejected_at,
      r.rejection_reason,
      u.status as matched_user_status,
      coalesce(
        (
          select json_agg(
            json_build_object(
              'restrictionId', cr.id,
              'courseId', cr.course_id,
              'courseName', rc.name,
              'status', cr.status,
              'attemptCount', cr.attempt_count,
              'restrictedAt', coalesce(cr.restricted_at, cr.last_attempt_at, cr.updated_at),
              'lastReason', cr.last_reason
            )
            order by cr.updated_at desc
          )
          from course_capture_restrictions cr
          join courses rc on rc.id = cr.course_id
          where cr.user_id = u.id
        ),
        '[]'::json
      ) as capture_restrictions,
      exists(
        select 1
        from otp_codes oc
        where oc.user_id = coalesce(
          r.matched_user_id,
          (select u2.id from users u2 where lower(u2.email) = lower(r.student_email) limit 1)
        )
          and oc.purpose = 'activation'
      ) as has_activation_otp,
      coalesce(
        (
          select json_agg(
            json_build_object(
              'id', i.id,
              'courseId', i.course_id,
              'courseTitle', i.course_title,
              'courseCode', i.course_code,
              'durationDays', i.duration_days,
              'price', i.price::float
            )
            order by i.id asc
          )
          from enrollment_request_items i
          where i.request_id = r.id
        ),
        '[]'::json
      ) as items,
      (
        select json_build_object(
          'id', pv.id,
          'transactionRef', pv.transaction_ref,
          'verifiedAmount', pv.verified_amount::float,
          'status', pv.status,
          'notes', pv.notes,
          'verifiedAt', pv.verified_at
        )
        from payment_verifications pv
        where pv.request_id = r.id and pv.status = 'verified'
        order by pv.verified_at desc, pv.id desc
        limit 1
      ) as latest_verification
    from enrollment_requests r
    left join users u on u.id = coalesce(
      r.matched_user_id,
      (select u2.id from users u2 where lower(u2.email) = lower(r.student_email) limit 1)
    )
    ${whereClause}
    order by r.created_at desc, r.id desc
    limit $${limitParamIdx} offset $${offsetParamIdx}
  `,
    [...params, pageSize, offset],
  );

  return {
    requests: rows,
    pagination: {
      page: safePage,
      pageSize,
      total,
      totalPages,
      hasPrev: safePage > 1,
      hasNext: safePage < totalPages,
    },
    stats: {
      total: Number(statsRow.total ?? 0),
      pending: Number(statsRow.pending ?? 0),
      approved: Number(statsRow.approved ?? 0),
      rejected: Number(statsRow.rejected ?? 0),
    },
  };
}
