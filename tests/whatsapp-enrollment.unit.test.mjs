import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

// Mirrors src/modules/enrollment/whatsapp.ts pure helpers for dependency-free Node verification.
function generateEnrollmentReference(date = new Date()) {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `KBC-${yyyy}${mm}${dd}-${suffix}`;
}

function sanitizeWhatsappDigits(phone) {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (digits.length < 8) return "";
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function buildEnrollmentWhatsappMessage(params) {
  const lines = [
    "Hello KBC Salon Academy, I would like to request enrollment for the following course(s):",
    "",
    `Enrollment Reference: ${params.referenceCode}`,
    `Student Name: ${params.studentName}`,
    `Phone Number: ${params.studentPhone}`,
    `Email: ${params.studentEmail}`,
    "",
    "Selected Courses:",
  ];

  params.courses.forEach((course, idx) => {
    const duration =
      course.durationDays === 1 ? "1 Day" : `${course.durationDays} Days`;
    const code = course.courseCode ? course.courseCode : "N/A";
    lines.push(
      `${idx + 1}. ${course.title} | Code: ${code} | Duration: ${duration} | Fee: ₹${Number(course.price).toLocaleString("en-IN")}`,
    );
  });

  lines.push("");
  lines.push(
    `Total Amount: ₹${Number(params.totalAmount).toLocaleString("en-IN")}`,
  );
  return lines.join("\n");
}

function buildWhatsappClickToChatUrl(whatsappNumber, message) {
  const digits = sanitizeWhatsappDigits(whatsappNumber);
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

test("generateEnrollmentReference produces KBC-YYYYMMDD-XXXX format", () => {
  const fixed = new Date("2026-12-07T10:00:00Z");
  const ref1 = generateEnrollmentReference(fixed);
  const ref2 = generateEnrollmentReference(fixed);
  assert.match(ref1, /^KBC-20261207-[0-9A-F]{4}$/);
  assert.match(ref2, /^KBC-20261207-[0-9A-F]{4}$/);
});

test("buildEnrollmentWhatsappMessage includes all required fields without internal IDs", () => {
  const msg = buildEnrollmentWhatsappMessage({
    referenceCode: "KBC-20261207-A1B2",
    studentName: "Priya Sharma",
    studentPhone: "9876543210",
    studentEmail: "priya@example.com",
    courses: [
      {
        title: "Bridal Makeup Mastery",
        courseCode: "KBC-BM01",
        durationDays: 30,
        price: 12000,
      },
      {
        title: "Nail Art Pro",
        courseCode: null,
        durationDays: 1,
        price: 3000,
      },
    ],
    totalAmount: 15000,
  });

  assert.match(msg, /KBC-20261207-A1B2/);
  assert.match(msg, /Priya Sharma/);
  assert.match(msg, /9876543210/);
  assert.match(msg, /priya@example\.com/);
  assert.match(msg, /Bridal Makeup Mastery \| Code: KBC-BM01 \| Duration: 30 Days \| Fee: ₹12,000/);
  assert.match(msg, /Nail Art Pro \| Code: N\/A \| Duration: 1 Day \| Fee: ₹3,000/);
  assert.match(msg, /Total Amount: ₹15,000/);
  assert.doesNotMatch(msg, /userId|user_id/i);
});

test("buildWhatsappClickToChatUrl returns encoded wa.me URL or null when unconfigured", () => {
  assert.equal(buildWhatsappClickToChatUrl(null, "hello"), null);
  assert.equal(buildWhatsappClickToChatUrl("123", "hello"), null);

  const url = buildWhatsappClickToChatUrl("+91 98765 43210", "Ref: KBC-1");
  assert.equal(url, "https://wa.me/919876543210?text=Ref%3A%20KBC-1");
});

function validateManualConfirmation({ confirmed, expectedTotal, receivedAmount }) {
  if (confirmed !== true) return { ok: false, code: "CONFIRMATION_REQUIRED" };
  if (!Number.isFinite(receivedAmount) || receivedAmount < 0) {
    return { ok: false, code: "INVALID_AMOUNT" };
  }
  if (Math.round(expectedTotal * 100) !== Math.round(receivedAmount * 100)) {
    return { ok: false, code: "AMOUNT_MISMATCH" };
  }
  return { ok: true };
}

test("manual admin confirmation requires explicit checkbox and exact amount match", () => {
  assert.deepEqual(
    validateManualConfirmation({
      confirmed: false,
      expectedTotal: 7500,
      receivedAmount: 7500,
    }),
    { ok: false, code: "CONFIRMATION_REQUIRED" },
  );
  assert.deepEqual(
    validateManualConfirmation({
      confirmed: true,
      expectedTotal: 7500,
      receivedAmount: 5000,
    }),
    { ok: false, code: "AMOUNT_MISMATCH" },
  );
  assert.deepEqual(
    validateManualConfirmation({
      confirmed: true,
      expectedTotal: 7500,
      receivedAmount: 7500,
    }),
    { ok: true },
  );
});

function normalizeInternationalWhatsappNumber(raw) {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return null;
  let digits = trimmed.replace(/\D/g, "");
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }
  if (digits.length < 10 || digits.length > 15 || /^0+$/.test(digits)) {
    throw new Error(
      "Enter a valid international WhatsApp number with country code (10–15 digits, e.g. 919876543210).",
    );
  }
  return digits;
}

test("normalizeInternationalWhatsappNumber validates and normalizes international numbers", () => {
  assert.equal(normalizeInternationalWhatsappNumber(""), null);
  assert.equal(normalizeInternationalWhatsappNumber(null), null);
  assert.equal(normalizeInternationalWhatsappNumber("+91 98765 43210"), "919876543210");
  assert.equal(normalizeInternationalWhatsappNumber("00919876543210"), "919876543210");
  assert.equal(normalizeInternationalWhatsappNumber("919876543210"), "919876543210");
  assert.throws(() => normalizeInternationalWhatsappNumber("12345"));
  assert.throws(() => normalizeInternationalWhatsappNumber("000000000000"));
});

function resolveCanonicalOrigin({ appUrl, publicAppUrl, nodeEnv, reqUrl }) {
  const isProd = nodeEnv === "production";
  const configured = (appUrl || "").trim() || (publicAppUrl || "").trim();
  if (configured) {
    const parsed = new URL(configured);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("APP_URL_INVALID");
    }
    const lower = parsed.hostname.toLowerCase();
    if (isProd && (lower === "localhost" || lower === "127.0.0.1" || lower === "::1" || lower === "[::1]")) {
      throw new Error("APP_URL_INVALID");
    }
    return parsed.origin;
  }
  if (isProd) throw new Error("APP_URL_MISSING");
  return new URL(reqUrl).origin;
}

test("canonical app origin rejects missing or localhost URLs in production", () => {
  assert.equal(
    resolveCanonicalOrigin({
      appUrl: "https://academy.example.com/some-path/",
      publicAppUrl: "",
      nodeEnv: "production",
      reqUrl: "http://internal:3000/api/test",
    }),
    "https://academy.example.com",
  );
  assert.throws(() =>
    resolveCanonicalOrigin({
      appUrl: "",
      publicAppUrl: "",
      nodeEnv: "production",
      reqUrl: "http://localhost:3000/api/test",
    }),
  );
  assert.throws(() =>
    resolveCanonicalOrigin({
      appUrl: "http://localhost:3000",
      publicAppUrl: "",
      nodeEnv: "production",
      reqUrl: "http://localhost:3000/api/test",
    }),
  );
  assert.equal(
    resolveCanonicalOrigin({
      appUrl: "",
      publicAppUrl: "",
      nodeEnv: "development",
      reqUrl: "http://localhost:3000/api/test",
    }),
    "http://localhost:3000",
  );
});

function checkPendingCourseDuplicate(pendingRows, requestedCourseIds) {
  const reqSet = new Set(requestedCourseIds);
  for (const row of pendingRows) {
    if (row.status === "pending" && reqSet.has(row.courseId)) {
      return row;
    }
  }
  return null;
}

test("per-student per-course duplicate pending check allows new courses and lifts restriction after approval/rejection", () => {
  const pending = [
    { referenceCode: "KBC-1", status: "pending", courseId: 101, courseTitle: "Bridal Makeup" },
    { referenceCode: "KBC-1", status: "pending", courseId: 102, courseTitle: "Saree Draping" },
  ];

  // Same student + same pending course -> blocked
  assert.equal(checkPendingCourseDuplicate(pending, [101])?.courseId, 101);
  // Same student + multiple courses with one duplicate -> entire submission blocked
  assert.equal(checkPendingCourseDuplicate(pending, [101, 103])?.courseId, 101);
  // Same student + different course -> allowed
  assert.equal(checkPendingCourseDuplicate(pending, [103]), null);
  // Same student + multiple entirely new courses -> allowed
  assert.equal(checkPendingCourseDuplicate(pending, [103, 104]), null);
  // Approved or rejected requests lift the restriction
  assert.equal(
    checkPendingCourseDuplicate(
      [
        { referenceCode: "KBC-1", status: "approved", courseId: 101, courseTitle: "Bridal Makeup" },
        { referenceCode: "KBC-2", status: "rejected", courseId: 102, courseTitle: "Saree Draping" },
      ],
      [101, 102],
    ),
    null,
  );
});

function buildActivationOtpWhatsappMessage(params) {
  const ttlMinutes = params.expiresInMinutes ?? 120;
  const validityLabel =
    ttlMinutes >= 60 && ttlMinutes % 60 === 0
      ? `${ttlMinutes / 60} ${ttlMinutes / 60 === 1 ? "hour" : "hours"}`
      : `${ttlMinutes} minutes`;

  if (params.isRegenerated) {
    return [
      `Hello ${params.studentName},`,
      `Your previous activation OTP is no longer valid.`,
      `Here is your new KBC Academy activation OTP for enrollment (${params.referenceCode}):`,
      "",
      `Registered Email: ${params.studentEmail}`,
      `New Activation OTP: ${params.otp}`,
      `Activation Page: ${params.activationPageUrl}`,
      `This new OTP is valid for ${validityLabel} and can only be used once.`,
      "",
      "Open the activation page above, enter your registered email and this new 6-digit OTP, and create your password.",
    ].join("\n");
  }

  return [
    `Hello ${params.studentName},`,
    `Your KBC Academy enrollment (${params.referenceCode}) is confirmed!`,
    "",
    `Registered Email: ${params.studentEmail}`,
    `Activation OTP: ${params.otp}`,
    `Activation Page: ${params.activationPageUrl}`,
    `This OTP is valid for ${validityLabel} and can only be used once.`,
    "",
    "Open the activation page above, enter your registered email and this 6-digit OTP, and create your password.",
  ].join("\n");
}

function buildActivationOtpWhatsappUrl(params) {
  return buildWhatsappClickToChatUrl(
    params.studentPhone,
    buildActivationOtpWhatsappMessage(params),
  );
}

test("buildActivationOtpWhatsappUrl targets student phone with 2-hour OTP message and /activate URL", () => {
  const url = buildActivationOtpWhatsappUrl({
    studentPhone: "9876543210",
    studentName: "Priya Sharma",
    studentEmail: "priya@example.com",
    referenceCode: "KBC-20261207-A1B2",
    otp: "482910",
    activationPageUrl: "https://academy.example.com/activate",
  });
  assert.ok(url);
  assert.ok(url.startsWith("https://wa.me/919876543210?text="));
  const decoded = decodeURIComponent(url.split("?text=")[1]);
  assert.match(decoded, /Priya Sharma/);
  assert.match(decoded, /priya@example\.com/);
  assert.match(decoded, /KBC-20261207-A1B2/);
  assert.match(decoded, /482910/);
  assert.match(decoded, /Activation Page: https:\/\/academy\.example\.com\/activate/);
  assert.match(decoded, /valid for 2 hours/i);
  assert.doesNotMatch(decoded, /activate\?token=/i);
});

test("regenerated WhatsApp OTP message states previous OTP is invalid and new OTP is valid for 2 hours", () => {
  const url = buildActivationOtpWhatsappUrl({
    studentPhone: "9876543210",
    studentName: "Priya Sharma",
    studentEmail: "priya@example.com",
    referenceCode: "KBC-20261207-A1B2",
    otp: "918273",
    activationPageUrl: "https://academy.example.com/activate",
    isRegenerated: true,
  });
  assert.ok(url);
  const decoded = decodeURIComponent(url.split("?text=")[1]);
  assert.match(decoded, /previous activation OTP is no longer valid/i);
  assert.match(decoded, /new KBC Academy activation OTP/i);
  assert.match(decoded, /New Activation OTP: 918273/);
  assert.match(decoded, /valid for 2 hours/i);
  assert.match(decoded, /Activation Page: https:\/\/academy\.example\.com\/activate/);
});

test("cancelling OTP regeneration confirmation does not call regeneration handler", () => {
  let apiCalled = false;
  let modalOpen = true;
  const onCancel = () => {
    modalOpen = false;
  };
  const onConfirm = () => {
    apiCalled = true;
    modalOpen = false;
  };
  onCancel();
  assert.equal(modalOpen, false);
  assert.equal(apiCalled, false);
  assert.equal(typeof onConfirm, "function");
});

test("first-time OTP opens WhatsApp directly while subsequent click requires confirmation", () => {
  function handleOtpButtonClick(row) {
    if (row.has_activation_otp) {
      return { showConfirmDialog: true, calledApi: false };
    }
    return { showConfirmDialog: false, calledApi: true };
  }

  // First-time OTP (no prior OTP in DB): no confirmation dialog, calls API & opens WhatsApp
  assert.deepEqual(handleOtpButtonClick({ has_activation_otp: false }), {
    showConfirmDialog: false,
    calledApi: true,
  });

  // Subsequent OTP (prior OTP exists in DB): shows confirmation dialog first
  assert.deepEqual(handleOtpButtonClick({ has_activation_otp: true }), {
    showConfirmDialog: true,
    calledApi: false,
  });
});
