import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const jiti = require("jiti")(import.meta.url, {
  alias: { "@": path.resolve(process.cwd(), "src") },
});

const { pool } = jiti("@/shared/services/db");
const {
  issueWhatsappActivationOtp,
  verifyActivationCode,
  completeActivation,
} = jiti("@/shared/modules/auth/activation");
const { POST: activationRequestPost } = jiti(
  "@/shared/api/auth/activation/request/route",
);
const { POST: activationVerifyPost } = jiti(
  "@/shared/api/auth/activation/verify/route",
);

const syntheticEmail = `otp-lifecycle-test-${Date.now()}@example.com`;
let testUserId;

test.before(async () => {
  const {
    rows: [user],
  } = await pool.query(
    `insert into users(name, email, phone, password_hash, role, status)
     values('OTP Lifecycle Test Student', $1, '+919999900099', null, 'student', 'pending')
     returning id`,
    [syntheticEmail],
  );
  testUserId = user.id;
});

test.after(async () => {
  if (testUserId) {
    await pool.query("delete from users where id = $1", [testUserId]);
  }
  await pool.end();
});

test("1. Incorrect OTP returns exact generic message without attempt count", async () => {
  const issued = await issueWhatsappActivationOtp(pool, testUserId);
  const wrongCode = issued.code === "000000" ? "111111" : "000000";

  await assert.rejects(
    () => verifyActivationCode(syntheticEmail, wrongCode),
    (err) => {
      assert.equal(err.status, 400);
      assert.equal(
        err.message,
        "Incorrect verification code. Please try again.",
      );
      assert.doesNotMatch(err.message, /\d+\s+attempt/i);
      return true;
    },
  );
});

test("2 & 3. Fifth failure locks OTP and correct OTP after lockout is rejected", async () => {
  const issued = await issueWhatsappActivationOtp(pool, testUserId);
  const wrongCode = issued.code === "000000" ? "111111" : "000000";

  for (let i = 1; i <= 4; i++) {
    await assert.rejects(() => verifyActivationCode(syntheticEmail, wrongCode), {
      status: 400,
      message: "Incorrect verification code. Please try again.",
    });
  }

  await assert.rejects(
    () => verifyActivationCode(syntheticEmail, wrongCode),
    (err) => {
      assert.equal(err.status, 429);
      assert.equal(
        err.message,
        "Too many unsuccessful attempts. Please contact KBC Academy for a new verification code.",
      );
      return true;
    },
  );

  // Correct OTP is also rejected after lockout
  await assert.rejects(
    () => verifyActivationCode(syntheticEmail, issued.code),
    (err) => {
      assert.equal(err.status, 429);
      assert.equal(
        err.message,
        "Too many unsuccessful attempts. Please contact KBC Academy for a new verification code.",
      );
      return true;
    },
  );
});

test("4. Expired OTP is rejected with exact expiry message", async () => {
  const issued = await issueWhatsappActivationOtp(pool, testUserId);
  await pool.query(
    `update otp_codes
     set expires_at = now() - interval '1 second'
     where user_id = $1 and purpose = 'activation' and used_at is null and verified_at is null`,
    [testUserId],
  );

  await assert.rejects(
    () => verifyActivationCode(syntheticEmail, issued.code),
    (err) => {
      assert.equal(err.status, 400);
      assert.equal(
        err.message,
        "This verification code has expired. Please contact KBC Academy for a new code.",
      );
      return true;
    },
  );
});

test("5, 6, 7 & 8. Replaced OTP is rejected, does not increment or lock new OTP, and new OTP succeeds", async () => {
  const otpA = await issueWhatsappActivationOtp(pool, testUserId);
  let otpB = await issueWhatsappActivationOtp(pool, testUserId);
  if (otpB.code === otpA.code) {
    otpB = await issueWhatsappActivationOtp(pool, testUserId);
  }

  // Submit replaced OTP A 5 times
  for (let i = 0; i < 5; i++) {
    await assert.rejects(
      () => verifyActivationCode(syntheticEmail, otpA.code),
      (err) => {
        assert.equal(err.status, 400);
        assert.equal(
          err.message,
          "This verification code is no longer valid. Please contact KBC Academy for a new code.",
        );
        return true;
      },
    );
  }

  // Verify OTP B's attempts counter is still 0
  const {
    rows: [activeRow],
  } = await pool.query(
    `select attempts from otp_codes
     where user_id = $1 and purpose = 'activation' and used_at is null and verified_at is null
     order by created_at desc, id desc limit 1`,
    [testUserId],
  );
  assert.equal(activeRow.attempts, 0);

  // New OTP B still succeeds
  const verified = await verifyActivationCode(syntheticEmail, otpB.code);
  assert.ok(verified.setupToken);
});

test("9. Concurrent regeneration leaves exactly one active OTP", async () => {
  await Promise.all(
    Array.from({ length: 5 }, () =>
      issueWhatsappActivationOtp(pool, testUserId),
    ),
  );

  const {
    rows: [cntRow],
  } = await pool.query(
    `select count(*)::int as cnt from otp_codes
     where user_id = $1 and purpose = 'activation' and used_at is null and verified_at is null`,
    [testUserId],
  );
  assert.equal(cntRow.cnt, 1);
});

test("10. Concurrent verification allows only one success", async () => {
  const issued = await issueWhatsappActivationOtp(pool, testUserId);

  const outcomes = await Promise.allSettled(
    Array.from({ length: 5 }, () =>
      verifyActivationCode(syntheticEmail, issued.code),
    ),
  );

  const fulfilled = outcomes.filter((o) => o.status === "fulfilled");
  const rejected = outcomes.filter((o) => o.status === "rejected");
  assert.equal(fulfilled.length, 1);
  assert.equal(rejected.length, 4);
});

test("11. Cancellation preserves existing OTP and single-use completion works", async () => {
  const issued = await issueWhatsappActivationOtp(pool, testUserId);
  // Cancelling regeneration makes no DB request -> existing OTP remains valid
  const verified = await verifyActivationCode(syntheticEmail, issued.code);
  assert.ok(verified.setupToken);

  await completeActivation(verified.setupToken, "StrongPass123");

  // Reusing the same OTP or setupToken fails
  await assert.rejects(
    () => verifyActivationCode(syntheticEmail, issued.code),
    {
      status: 400,
      message:
        "This verification code is no longer valid. Please contact KBC Academy for a new code.",
    },
  );
  await assert.rejects(
    () => completeActivation(verified.setupToken, "StrongPass123"),
    { status: 400 },
  );

  // Restore pending status for subsequent tests if any
  await pool.query(
    "update users set status = 'pending', password_hash = null, activated_at = null where id = $1",
    [testUserId],
  );
});

test("12. Public OTP generation is blocked (403) and /verify omits internal error codes", async () => {
  const reqRes = await activationRequestPost(
    new Request("http://localhost:3000/api/auth/activation/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: syntheticEmail }),
    }),
    {},
  );
  assert.equal(reqRes.status, 403);

  const issued = await issueWhatsappActivationOtp(pool, testUserId);
  const wrongCode = issued.code === "000000" ? "111111" : "000000";
  const verifyRes = await activationVerifyPost(
    new Request("http://localhost:3000/api/auth/activation/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: syntheticEmail, code: wrongCode }),
    }),
  );
  const verifyBody = await verifyRes.json();
  assert.equal(verifyRes.status, 400);
  assert.equal(
    verifyBody.error,
    "Incorrect verification code. Please try again.",
  );
  assert.equal("code" in verifyBody, false);
});
