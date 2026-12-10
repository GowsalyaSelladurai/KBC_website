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
const { createEnrollmentRequest } = jiti("@/shared/modules/enrollment/requests");
const { HttpError } = jiti("@/shared/utils/api");

test("concurrent createEnrollmentRequest calls for same student+course serialize and reject duplicate pending", async () => {
  const uniqueEmail = `e2e-conc-${Date.now()}@kbc.test`;
  const uniquePhone = "919000099991";

  const { rows: [pubCourse] } = await pool.query(
    "SELECT id FROM courses WHERE status = 'published' AND active = true ORDER BY id ASC LIMIT 1",
  );
  assert.ok(pubCourse, "Expected at least one published active course");

  let createdRequestId = null;
  try {
    const payload = {
      name: "[E2E-CONC] Concurrent Student",
      email: uniqueEmail,
      phone: uniquePhone,
      courseIds: [pubCourse.id],
    };

    const results = await Promise.allSettled([
      createEnrollmentRequest(payload),
      createEnrollmentRequest(payload),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    assert.equal(fulfilled.length, 1, "Exactly one concurrent request should succeed");
    assert.equal(rejected.length, 1, "Second concurrent request should be rejected");
    createdRequestId = fulfilled[0].value.request.id;

    assert.ok(rejected[0].reason instanceof HttpError);
    assert.equal(rejected[0].reason.status, 409);
    assert.equal(rejected[0].reason.code, "DUPLICATE_PENDING_COURSE");
  } finally {
    if (createdRequestId) {
      await pool.query("DELETE FROM enrollment_requests WHERE id = $1", [
        createdRequestId,
      ]);
    }
  }
});

test("pg_advisory_xact_lock serializes concurrent course-image lock acquisitions across separate pool clients", async () => {
  const lockKey = "kbc:course-image:e2e-concurrency-test.jpg";
  const events = [];

  const c1 = await pool.connect();
  const c2 = await pool.connect();
  try {
    await c1.query("BEGIN");
    await c1.query("SELECT pg_advisory_xact_lock(hashtext($1))", [lockKey]);
    events.push("c1:acquired");

    const p2 = (async () => {
      await c2.query("BEGIN");
      await c2.query("SELECT pg_advisory_xact_lock(hashtext($1))", [lockKey]);
      events.push("c2:acquired");
      await c2.query("COMMIT");
      events.push("c2:committed");
    })();

    await new Promise((r) => setTimeout(r, 120));
    assert.deepEqual(events, ["c1:acquired"]);

    await c1.query("COMMIT");
    events.push("c1:committed");

    await p2;
    assert.deepEqual(events, [
      "c1:acquired",
      "c1:committed",
      "c2:acquired",
      "c2:committed",
    ]);
  } finally {
    await c1.query("ROLLBACK").catch(() => {});
    await c2.query("ROLLBACK").catch(() => {});
    c1.release();
    c2.release();
  }
});
