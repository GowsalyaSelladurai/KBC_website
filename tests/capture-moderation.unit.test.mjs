// Pure unit tests (no DB / server): node --test tests/capture-moderation.unit.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  ACK_QUIET_MS,
  decideAck,
  decideReport,
  getBlockKind,
  buildModerationMessage,
} from "../src/shared/services/learning/captureRules.ts";
import { computeEmbedTokenExpiry } from "../src/shared/services/bunnyToken.ts";

const T0 = new Date("2026-12-09T10:00:00Z");
const ms = (d, n) => new Date(d.getTime() + n);
const fresh = () => ({
  status: "OK",
  attemptCount: 0,
  warningAckAt: null,
  lastSignalAt: null,
});

// Mirrors what reportStudentCaptureAttempt / acknowledgeCaptureWarning persist.
function applyReport(row, now) {
  const d = decideReport(row);
  if (d.kind === "already-restricted") return row;
  if (d.kind === "continuation") return { ...row, lastSignalAt: now };
  return {
    status: d.nextStatus,
    attemptCount: d.nextAttemptCount,
    warningAckAt: null,
    lastSignalAt: now,
  };
}
function applyAck(row, now) {
  const d = decideAck(row, now);
  return d.ok && !d.alreadyClear ? { ...row, warningAckAt: now } : row;
}

test("first attempt -> WARNING and blocks playback until acknowledged", () => {
  const row = applyReport(fresh(), T0);
  assert.equal(row.status, "WARNING");
  assert.equal(row.attemptCount, 1);
  assert.equal(getBlockKind(row), "WARNING");
  assert.equal(
    buildModerationMessage("WARNING"),
    "Stop screen recording to continue watching your lesson.",
  );
});

test("repeated signals in the same capture session are not counted", () => {
  let row = applyReport(fresh(), T0);
  for (let i = 1; i <= 10; i++) row = applyReport(row, ms(T0, i * 2000));
  assert.equal(row.attemptCount, 1);
  assert.equal(row.status, "WARNING");
  assert.equal(decideReport(row).kind, "continuation");
});

test("cannot resume while signal is recent; can after quiet period", () => {
  let row = applyReport(fresh(), T0);
  const early = decideAck(row, ms(T0, 1000));
  assert.equal(early.ok, false);
  assert.equal(early.reason, "TOO_SOON");
  assert.ok(early.retryAfterMs > 0);

  // continuing signal extends the quiet window
  row = applyReport(row, ms(T0, 4000));
  assert.equal(decideAck(row, ms(T0, 4000 + ACK_QUIET_MS - 1)).ok, false);

  const ok = decideAck(row, ms(T0, 4000 + ACK_QUIET_MS));
  assert.equal(ok.ok, true);
  row = applyAck(row, ms(T0, 4000 + ACK_QUIET_MS));
  assert.equal(getBlockKind(row), null);
});

test("second attempt after acknowledging restricts the whole course", () => {
  let row = applyReport(fresh(), T0);
  row = applyAck(row, ms(T0, 10_000));
  row = applyReport(row, ms(T0, 20_000));
  assert.equal(row.status, "RESTRICTED");
  assert.equal(row.attemptCount, 2);
  assert.equal(getBlockKind(row), "RESTRICTED");
  assert.match(buildModerationMessage("RESTRICTED"), /contact the administrator/);
});

test("RESTRICTED cannot be bypassed by acknowledge or further reports", () => {
  let row = { ...fresh(), status: "RESTRICTED", attemptCount: 2 };
  const ack = decideAck(row, ms(T0, 999_999));
  assert.equal(ack.ok, false);
  assert.equal(ack.reason, "RESTRICTED");
  assert.equal(decideReport(row).kind, "already-restricted");
  row = applyReport(row, T0);
  assert.equal(getBlockKind(row), "RESTRICTED");
});

test("acknowledge without any warning is a harmless no-op", () => {
  assert.deepEqual(decideAck(null, T0), { ok: true, alreadyClear: true });
  assert.deepEqual(decideAck(fresh(), T0), { ok: true, alreadyClear: true });
});

test("admin Resume starts a new moderation period (counter reset)", () => {
  let row = applyReport(applyAck(applyReport(fresh(), T0), ms(T0, 10_000)), ms(T0, 20_000));
  assert.equal(getBlockKind(row), "RESTRICTED");
  // what applyAdminCourseCaptureAction('resume') persists:
  row = { ...row, status: "OK", attemptCount: 0, warningAckAt: null };
  assert.equal(getBlockKind(row), null);
  row = applyReport(row, ms(T0, 30_000));
  assert.equal(row.status, "WARNING");
  assert.equal(row.attemptCount, 1);
});

test("clean student with no row is never blocked", () => {
  assert.equal(getBlockKind(null), null);
  assert.equal(getBlockKind(fresh()), null);
});

test("embed token never outlives enrollment and TTL is short when requested", () => {
  const now = 1_800_000_000;
  const in5min = new Date((now + 300) * 1000);
  assert.equal(computeEmbedTokenExpiry({ nowSec: now, ttlSeconds: 600 }), now + 600);
  assert.equal(
    computeEmbedTokenExpiry({ nowSec: now, ttlSeconds: 600, maxExpiresAt: in5min }),
    now + 300,
  );
  // enrollment ends in 20s: token must not be extended to the 60s minimum
  const in20s = new Date((now + 20) * 1000);
  assert.equal(
    computeEmbedTokenExpiry({ nowSec: now, ttlSeconds: 600, maxExpiresAt: in20s }),
    now + 20,
  );
});

test("CourseCaptureAlertsPanel implements 15s visible auto-refresh, focus/visibility listeners, cleanup, and overlap guard", async () => {
  const { readFile } = await import("node:fs/promises");
  const src = await readFile(
    new URL("../src/components/admin/CourseCaptureAlertsPanel.tsx", import.meta.url),
    "utf8",
  );
  assert.match(src, /inFlightRef\.current/);
  assert.match(src, /window\.setInterval\(refreshIfVisible,\s*15_000\)/);
  assert.match(src, /window\.addEventListener\("focus",\s*refreshIfVisible\)/);
  assert.match(src, /document\.addEventListener\("visibilitychange",\s*refreshIfVisible\)/);
  assert.match(src, /window\.clearInterval\(intervalId\)/);
  assert.match(src, /window\.removeEventListener\("focus",\s*refreshIfVisible\)/);
  assert.match(src, /document\.removeEventListener\("visibilitychange",\s*refreshIfVisible\)/);
});

test("admin course-capture-alerts API enforces requireUser(true) and allows non-zero alert IDs", async () => {
  const { readFile } = await import("node:fs/promises");
  const src = await readFile(
    new URL("../src/app/api/admin/course-capture-alerts/route.ts", import.meta.url),
    "utf8",
  );
  const getRequireMatches = src.match(/await requireUser\(true\)/g) ?? [];
  assert.equal(getRequireMatches.length, 2);
  assert.match(src, /!Number\.isSafeInteger\(id\)\s*\|\|\s*id\s*===\s*0/);
});