import "dotenv/config";
import crypto from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";
const RAW_ADMIN_COOKIE = (process.env.TEST_ADMIN_COOKIE || "").trim();
const ADMIN_COOKIE = RAW_ADMIN_COOKIE
  ? RAW_ADMIN_COOKIE.startsWith("kbc=")
    ? RAW_ADMIN_COOKIE
    : `kbc=${RAW_ADMIN_COOKIE}`
  : "";
const RUN_ID = `wa-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
const UNIQUE_DIGITS = `${String(Date.now()).slice(-6)}${String(
  Math.floor(1000 + Math.random() * 9000),
)}`;
const SYNTHETIC_PHONE = `9${UNIQUE_DIGITS.slice(0, 9)}`;
const OTHER_PHONE = `8${UNIQUE_DIGITS.slice(0, 9)}`;
const SYNTHETIC_EMAIL = `student-${RUN_ID}@example.com`;
const OTHER_EMAIL = `other-${RUN_ID}@example.com`;
const DUP_EMAIL = `dup-${RUN_ID}@example.com`;
const DRAFT_EMAIL = `draft-${RUN_ID}@example.com`;
const COURSE_CODES = [
  `CODE1-${RUN_ID}`,
  `CODE2-${RUN_ID}`,
  `DRAFT-${RUN_ID}`,
  `CODE3-${RUN_ID}`,
  `CODE4-${RUN_ID}`,
];

const createdCourseIds = [];
const createdRequestIds = [];
const createdPaymentIds = [];
const createdUserIds = [];

test.before(async () => {
  const [existingUser, existingCourse, existingRequest, existingPayment] =
    await Promise.all([
      prisma.user.findFirst({
        where: {
          OR: [
            {
              email: {
                in: [SYNTHETIC_EMAIL, OTHER_EMAIL, DUP_EMAIL, DRAFT_EMAIL],
              },
            },
            { phone: { in: [SYNTHETIC_PHONE, OTHER_PHONE] } },
          ],
        },
        select: { id: true },
      }),
      prisma.course.findFirst({
        where: { courseCode: { in: COURSE_CODES } },
        select: { id: true },
      }),
      prisma.enrollmentRequest.findFirst({
        where: {
          OR: [
            {
              studentEmail: {
                in: [SYNTHETIC_EMAIL, OTHER_EMAIL, DUP_EMAIL, DRAFT_EMAIL],
              },
            },
            { studentPhone: { in: [SYNTHETIC_PHONE, OTHER_PHONE] } },
          ],
        },
        select: { id: true },
      }),
      prisma.payment.findFirst({
        where: {
          payerEmail: {
            in: [SYNTHETIC_EMAIL, OTHER_EMAIL, DUP_EMAIL, DRAFT_EMAIL],
          },
        },
        select: { id: true },
      }),
    ]);

  if (existingUser || existingCourse || existingRequest || existingPayment) {
    throw new Error(
      "Synthetic test identifier collided with an existing record; aborting safely.",
    );
  }
});

test.after(async () => {
  try {
    if (createdRequestIds.length > 0) {
      await prisma.enrollmentRequest.deleteMany({
        where: { id: { in: createdRequestIds } },
      });
    }

    if (createdPaymentIds.length > 0) {
      await prisma.payment.deleteMany({
        where: { id: { in: createdPaymentIds } },
      });
    }

    if (createdCourseIds.length > 0) {
      await prisma.course.deleteMany({
        where: { id: { in: createdCourseIds } },
      });
    }

    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
});

test("1. Multi-course request creation, duplicate rejection, and invalid course rejection", async () => {
  const c1 = await prisma.course.create({
    data: {
      courseCode: COURSE_CODES[0],
      title: `Course One ${RUN_ID}`,
      durationDays: 30,
      price: 5000,
      status: "PUBLISHED",
      active: true,
    },
  });
  createdCourseIds.push(c1.id);

  const c2 = await prisma.course.create({
    data: {
      courseCode: COURSE_CODES[1],
      title: `Course Two ${RUN_ID}`,
      durationDays: 15,
      price: 2500,
      status: "PUBLISHED",
      active: true,
    },
  });
  createdCourseIds.push(c2.id);

  const draft = await prisma.course.create({
    data: {
      courseCode: COURSE_CODES[2],
      title: `Draft Course ${RUN_ID}`,
      durationDays: 10,
      price: 1000,
      status: "DRAFT",
      active: true,
    },
  });
  createdCourseIds.push(draft.id);

  // Duplicate courses rejected
  const dupRes = await fetch(`${BASE_URL}/api/enrollment-requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Test Student",
      email: DUP_EMAIL,
      phone: SYNTHETIC_PHONE,
      courseIds: [c1.id, c1.id],
    }),
  });
  assert.equal(dupRes.status, 400);

  // Draft/unpublished course rejected
  const draftRes = await fetch(`${BASE_URL}/api/enrollment-requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Test Student",
      email: DRAFT_EMAIL,
      phone: SYNTHETIC_PHONE,
      courseIds: [c1.id, draft.id],
    }),
  });
  assert.equal(draftRes.status, 400);

  // Valid multi-course request
  const okRes = await fetch(`${BASE_URL}/api/enrollment-requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Asha Devi",
      email: SYNTHETIC_EMAIL,
      phone: SYNTHETIC_PHONE,
      courseIds: [c1.id, c2.id],
    }),
  });
  assert.equal(okRes.status, 201);
  const body = await okRes.json();
  createdRequestIds.push(body.request.id);

  assert.match(body.request.referenceCode, /^KBC-\d{8}-[0-9A-F]{4}$/);
  assert.equal(body.request.totalAmount, 7500);
  assert.equal(body.items.length, 2);
  assert.match(body.whatsappMessage, /Asha Devi/);
  assert.match(body.whatsappMessage, new RegExp(COURSE_CODES[0]));
  assert.match(body.whatsappMessage, new RegExp(COURSE_CODES[1]));
});

test("1b. Per-student per-course duplicate pending request prevention", async () => {
  const c1Id = createdCourseIds[0];
  const c3 = await prisma.course.create({
    data: {
      courseCode: COURSE_CODES[3],
      title: `Course Three ${RUN_ID}`,
      durationDays: 20,
      price: 3000,
      status: "PUBLISHED",
      active: true,
    },
  });
  createdCourseIds.push(c3.id);

  const c4 = await prisma.course.create({
    data: {
      courseCode: COURSE_CODES[4],
      title: `Course Four ${RUN_ID}`,
      durationDays: 10,
      price: 2000,
      status: "PUBLISHED",
      active: true,
    },
  });
  createdCourseIds.push(c4.id);

  // Same student + same pending course -> blocked (409)
  const dupSingleRes = await fetch(`${BASE_URL}/api/enrollment-requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Asha Devi",
      email: SYNTHETIC_EMAIL,
      phone: SYNTHETIC_PHONE,
      courseIds: [c1Id],
    }),
  });
  assert.equal(dupSingleRes.status, 409);

  // Same student + multiple courses with one duplicate -> entire submission blocked (409)
  const dupOverlapRes = await fetch(`${BASE_URL}/api/enrollment-requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Asha Devi",
      email: SYNTHETIC_EMAIL,
      phone: SYNTHETIC_PHONE,
      courseIds: [c1Id, c3.id],
    }),
  });
  assert.equal(dupOverlapRes.status, 409);

  // Same student + different course -> allowed (201)
  const diffCourseRes = await fetch(`${BASE_URL}/api/enrollment-requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Asha Devi",
      email: SYNTHETIC_EMAIL,
      phone: SYNTHETIC_PHONE,
      courseIds: [c3.id],
    }),
  });
  assert.equal(diffCourseRes.status, 201);
  const diffCourseBody = await diffCourseRes.json();
  createdRequestIds.push(diffCourseBody.request.id);

  // Same student + multiple entirely new courses -> allowed (201)
  const multiNewRes = await fetch(`${BASE_URL}/api/enrollment-requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Asha Devi",
      email: SYNTHETIC_EMAIL,
      phone: SYNTHETIC_PHONE,
      courseIds: [c4.id],
    }),
  });
  assert.equal(multiNewRes.status, 201);
  const multiNewBody = await multiNewRes.json();
  createdRequestIds.push(multiNewBody.request.id);

  // Different student + same course -> allowed (201)
  const otherStudentRes = await fetch(`${BASE_URL}/api/enrollment-requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Other Student",
      email: OTHER_EMAIL,
      phone: OTHER_PHONE,
      courseIds: [c1Id],
    }),
  });
  assert.equal(otherStudentRes.status, 201);
  const otherStudentBody = await otherStudentRes.json();
  createdRequestIds.push(otherStudentBody.request.id);
});

test(
  "2. Manual admin confirmation, activation link origin, token lifecycle, login, and active student protection",
  { skip: !ADMIN_COOKIE },
  async () => {
    const authPreflight = await fetch(
      `${BASE_URL}/api/admin/enrollment-requests`,
      {
        headers: { Cookie: ADMIN_COOKIE },
      },
    );
    assert.equal(
      authPreflight.status,
      200,
      `Admin authentication preflight failed (HTTP ${authPreflight.status}). TEST_ADMIN_COOKIE is invalid, expired, or superseded by a newer admin login.`,
    );

    const reqId = createdRequestIds[0];
    assert.ok(reqId);

    // Non-admin confirmation is rejected (401/403)
    const unauthRes = await fetch(
      `${BASE_URL}/api/admin/enrollment-requests/${reqId}/approve`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmed: true,
          receivedAmount: 7500,
        }),
      },
    );
    assert.ok(unauthRes.status === 401 || unauthRes.status === 403);

    // Confirmation fails without explicit checkbox
    const noCheckRes = await fetch(
      `${BASE_URL}/api/admin/enrollment-requests/${reqId}/approve`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: ADMIN_COOKIE,
        },
        body: JSON.stringify({
          confirmed: false,
          receivedAmount: 7500,
        }),
      },
    );
    assert.equal(noCheckRes.status, 400);

    // Confirmation fails with incorrect amount (and rolls back / leaves request pending)
    const wrongAmtRes = await fetch(
      `${BASE_URL}/api/admin/enrollment-requests/${reqId}/approve`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: ADMIN_COOKIE,
        },
        body: JSON.stringify({
          confirmed: true,
          receivedAmount: 5000,
          transactionRef: `UTR-WRONG-${RUN_ID}`,
        }),
      },
    );
    assert.equal(wrongAmtRes.status, 400);

    const stillPending = await prisma.enrollmentRequest.findUnique({
      where: { id: reqId },
      include: { paymentVerifications: true },
    });
    assert.equal(stillPending?.status, "PENDING");
    assert.equal(stillPending?.paymentVerifications.length, 0);

    // Concurrent approval attempts: only one succeeds, repeated/concurrent one fails cleanly
    const [r1, r2] = await Promise.all([
      fetch(`${BASE_URL}/api/admin/enrollment-requests/${reqId}/approve`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: ADMIN_COOKIE,
        },
        body: JSON.stringify({
          confirmed: true,
          receivedAmount: 7500,
          transactionRef: `UTR-${RUN_ID}`,
          notes: "Checked in UPI app",
        }),
      }),
      fetch(`${BASE_URL}/api/admin/enrollment-requests/${reqId}/approve`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: ADMIN_COOKIE,
        },
        body: JSON.stringify({
          confirmed: true,
          receivedAmount: 7500,
          transactionRef: `UTR-${RUN_ID}`,
        }),
      }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [200, 409]);

    const approvedBody = r1.status === 200 ? await r1.json() : await r2.json();
    if (approvedBody.paymentId) createdPaymentIds.push(approvedBody.paymentId);
    if (approvedBody.account?.id) createdUserIds.push(approvedBody.account.id);

    assert.equal(approvedBody.enrollments.length, 2);
    assert.ok(approvedBody.otpWhatsappUrl);
    assert.ok(
      approvedBody.otpWhatsappUrl.startsWith(
        `https://wa.me/91${SYNTHETIC_PHONE}?text=`,
      ),
    );
    const decodedOtpMsg = decodeURIComponent(
      approvedBody.otpWhatsappUrl.split("?text=")[1],
    );
    assert.match(decodedOtpMsg, /Asha Devi/);
    assert.match(decodedOtpMsg, new RegExp(SYNTHETIC_EMAIL));
    assert.match(decodedOtpMsg, new RegExp(approvedBody.referenceCode));
    assert.match(
      decodedOtpMsg,
      new RegExp(`Activation Page: ${new URL(BASE_URL).origin}/activate`),
    );
    assert.match(decodedOtpMsg, /2 hours/i);
    assert.doesNotMatch(decodedOtpMsg, /activate\?token=/i);
    const otpMatch = decodedOtpMsg.match(/Activation OTP:\s*(\d{6})/);
    assert.ok(otpMatch, "Expected 6-digit Activation OTP in WhatsApp message");
    const firstOtp = otpMatch[1];

    // Verify OTP expiry in DB is ~2 hours (between 115 and 125 minutes from now)
    const latestOtpRow = await prisma.otpCode.findFirst({
      where: { userId: approvedBody.account.id, purpose: "ACTIVATION", usedAt: null },
      orderBy: { createdAt: "desc" },
    });
    assert.ok(latestOtpRow);
    const minutesUntilExpiry =
      (latestOtpRow.expiresAt.getTime() - Date.now()) / 60_000;
    assert.ok(
      minutesUntilExpiry > 115 && minutesUntilExpiry <= 125,
      `Expected ~120 minute expiry, got ${minutesUntilExpiry}`,
    );

    // Repeated approval is rejected (409)
    const repeatRes = await fetch(
      `${BASE_URL}/api/admin/enrollment-requests/${reqId}/approve`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: ADMIN_COOKIE,
        },
        body: JSON.stringify({
          confirmed: true,
          receivedAmount: 7500,
        }),
      },
    );
    assert.equal(repeatRes.status, 409);

    // Wrong OTP + 5 incorrect attempts lockout
    const wrongOtp = firstOtp === "000000" ? "111111" : "000000";
    for (let attempt = 1; attempt <= 4; attempt++) {
      const badVerify = await fetch(`${BASE_URL}/api/auth/activation/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: SYNTHETIC_EMAIL, code: wrongOtp }),
      });
      assert.equal(badVerify.status, 400);
    }
    const fifthAttempt = await fetch(`${BASE_URL}/api/auth/activation/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: SYNTHETIC_EMAIL, code: wrongOtp }),
    });
    assert.equal(fifthAttempt.status, 429);

    // Admin regenerates OTP -> invalidates previous OTP and issues a new 6-digit OTP
    const regenRes = await fetch(
      `${BASE_URL}/api/admin/enrollment-requests/${reqId}/activation-otp`,
      {
        method: "POST",
        headers: { Cookie: ADMIN_COOKIE },
      },
    );
    assert.equal(regenRes.status, 200);
    const regenBody = await regenRes.json();
    assert.ok(regenBody.otpWhatsappUrl);
    const regenMsg = decodeURIComponent(
      regenBody.otpWhatsappUrl.split("?text=")[1],
    );
    assert.match(regenMsg, /previous activation OTP is no longer valid/i);
    assert.match(regenMsg, /2 hours/i);
    const regenMatch = regenMsg.match(/New Activation OTP:\s*(\d{6})/);
    assert.ok(regenMatch);
    const secondOtp = regenMatch[1];

    // Previous OTP is invalidated
    if (firstOtp !== secondOtp) {
      const oldOtpRes = await fetch(`${BASE_URL}/api/auth/activation/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: SYNTHETIC_EMAIL, code: firstOtp }),
      });
      assert.equal(oldOtpRes.status, 400);
    }

    // Expired OTP rejection (synthetic expired OTP on pending synthetic user)
    const expiredOtp = "654321";
    const secret = process.env.JWT_SECRET;
    assert.ok(secret);
    const expiredOtpHash = crypto
      .createHmac("sha256", secret)
      .update(`${approvedBody.account.id}:activation:${expiredOtp}`)
      .digest("hex");
    const expiredRow = await prisma.otpCode.create({
      data: {
        userId: approvedBody.account.id,
        purpose: "ACTIVATION",
        channel: "EMAIL",
        destination: SYNTHETIC_EMAIL,
        codeHash: expiredOtpHash,
        expiresAt: new Date(Date.now() - 60_000),
      },
    });
    const expiredVerifyRes = await fetch(
      `${BASE_URL}/api/auth/activation/verify`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: SYNTHETIC_EMAIL, code: expiredOtp }),
      },
    );
    assert.equal(expiredVerifyRes.status, 400);
    await prisma.otpCode.delete({ where: { id: expiredRow.id } });

    // Correct email + valid OTP -> setupToken -> complete password creation
    const verifyOtpRes = await fetch(
      `${BASE_URL}/api/auth/activation/verify`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: SYNTHETIC_EMAIL, code: secondOtp }),
      },
    );
    assert.equal(verifyOtpRes.status, 200);
    const verifyBody = await verifyOtpRes.json();
    assert.ok(verifyBody.setupToken);

    const activate1 = await fetch(`${BASE_URL}/api/auth/activation/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        setupToken: verifyBody.setupToken,
        password: "Password123",
      }),
    });
    assert.equal(activate1.status, 200);

    const activatedUser = await prisma.user.findUnique({
      where: { id: approvedBody.account.id },
      select: { status: true, passwordHash: true },
    });
    assert.equal(activatedUser?.status, "ACTIVE");
    assert.ok(activatedUser?.passwordHash);

    // Login using the new password
    const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identifier: SYNTHETIC_EMAIL,
        password: "Password123",
        expectedRole: "student",
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    assert.equal(loginBody.role, "student");

    // Reusing the same OTP or setupToken fails
    const reuseOtpRes = await fetch(`${BASE_URL}/api/auth/activation/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: SYNTHETIC_EMAIL, code: secondOtp }),
    });
    assert.equal(reuseOtpRes.status, 400);

    const reuseSetupRes = await fetch(
      `${BASE_URL}/api/auth/activation/complete`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          setupToken: verifyBody.setupToken,
          password: "Password456",
        }),
      },
    );
    assert.equal(reuseSetupRes.status, 400);

    // Already-active student cannot regenerate activation OTP
    const regenActiveRes = await fetch(
      `${BASE_URL}/api/admin/enrollment-requests/${reqId}/activation-otp`,
      {
        method: "POST",
        headers: { Cookie: ADMIN_COOKIE },
      },
    );
    assert.equal(regenActiveRes.status, 409);

    // Existing active student: (a) duplicate UTR rejected, (b) optional null UTR succeeds,
    // (c) active enrollment NOT extended, (d) NO otpWhatsappUrl, (e) password hash unchanged
    const beforeEnrollment = await prisma.enrollment.findFirst({
      where: {
        userId: approvedBody.account.id,
        courseId: createdCourseIds[0],
      },
    });
    assert.ok(beforeEnrollment);

    const req2Res = await fetch(`${BASE_URL}/api/enrollment-requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Asha Devi",
        email: SYNTHETIC_EMAIL,
        phone: SYNTHETIC_PHONE,
        courseIds: [createdCourseIds[0]],
      }),
    });
    assert.equal(req2Res.status, 201);
    const req2Body = await req2Res.json();
    createdRequestIds.push(req2Body.request.id);

    const dupUtrRes = await fetch(
      `${BASE_URL}/api/admin/enrollment-requests/${req2Body.request.id}/approve`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: ADMIN_COOKIE,
        },
        body: JSON.stringify({
          confirmed: true,
          receivedAmount: 5000,
          transactionRef: `UTR-${RUN_ID}`,
        }),
      },
    );
    assert.equal(dupUtrRes.status, 409);

    const noUtrRes = await fetch(
      `${BASE_URL}/api/admin/enrollment-requests/${req2Body.request.id}/approve`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: ADMIN_COOKIE,
        },
        body: JSON.stringify({
          confirmed: true,
          receivedAmount: 5000,
          transactionRef: null,
        }),
      },
    );
    assert.equal(noUtrRes.status, 200);
    const noUtrBody = await noUtrRes.json();
    if (noUtrBody.paymentId) createdPaymentIds.push(noUtrBody.paymentId);
    assert.equal(noUtrBody.otpWhatsappUrl, null);
    assert.equal(noUtrBody.enrollments[0].action, "skipped_active");

    const userAfterSecondApproval = await prisma.user.findUnique({
      where: { id: approvedBody.account.id },
      select: { passwordHash: true },
    });
    assert.equal(
      userAfterSecondApproval?.passwordHash,
      activatedUser.passwordHash,
    );

    const afterEnrollment = await prisma.enrollment.findUnique({
      where: { id: beforeEnrollment.id },
    });
    assert.equal(
      afterEnrollment?.expiresAt.getTime(),
      beforeEnrollment.expiresAt.getTime(),
    );

    // Previously pending request rejected -> same course can be requested again
    const pendingC3ReqId = createdRequestIds[1];
    if (pendingC3ReqId) {
      const rejectRes = await fetch(
        `${BASE_URL}/api/admin/enrollment-requests/${pendingC3ReqId}/reject`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: ADMIN_COOKIE,
          },
          body: JSON.stringify({ reason: "Test rejection" }),
        },
      );
      assert.equal(rejectRes.status, 200);

      const reRequestC3 = await fetch(`${BASE_URL}/api/enrollment-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Asha Devi",
          email: SYNTHETIC_EMAIL,
          phone: SYNTHETIC_PHONE,
          courseIds: [createdCourseIds[3]],
        }),
      });
      assert.equal(reRequestC3.status, 201);
      const reRequestC3Body = await reRequestC3.json();
      createdRequestIds.push(reRequestC3Body.request.id);
    }
  },
);
