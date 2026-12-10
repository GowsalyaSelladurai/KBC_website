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
  createInitialWatchSession,
  processWatchHeartbeat,
  assertWatchCompletionEligible,
  WatchVerificationError,
} = jiti("@/shared/services/learning/watchVerification");

const E2E_USER_ID = 25;
const E2E_COURSE_ID = 7;
const E2E_LESSON_ID = 3;
const TEST_LOCK_KEY = `kbc:test:watch-progress:${E2E_USER_ID}:${E2E_LESSON_ID}`;

test("real PostgreSQL watch-progress integration: session lifecycle, FOR UPDATE concurrency, idempotency, and DB authority", async () => {
  const lockClient = await pool.connect();
  let beforeRow = null;

  try {
    // Serialize concurrent test runs targeting the same isolated E2E record
    await lockClient.query("SELECT pg_advisory_lock(hashtext($1))", [
      TEST_LOCK_KEY,
    ]);

    // Snapshot the complete original row before modifying it
    const {
      rows: [snapshot],
    } = await pool.query(
      `SELECT
         id, user_id, video_id, completed, completed_at, watched_seconds,
         last_heartbeat_at, watch_session_id, watch_seq, last_heartbeat_seq,
         last_heartbeat_credited_seconds, last_heartbeat_is_playing,
         last_heartbeat_is_seeking, last_heartbeat_tick_ms,
         created_at, updated_at
       FROM video_progress
       WHERE user_id = $1 AND video_id = $2`,
      [E2E_USER_ID, E2E_LESSON_ID],
    );
    beforeRow = snapshot ? { ...snapshot } : null;

    // Reset only isolated E2E row so test starts cleanly at 0s
    await pool.query(
      "DELETE FROM video_progress WHERE user_id = $1 AND video_id = $2",
      [E2E_USER_ID, E2E_LESSON_ID],
    );

    // 1. Initialize session in real PostgreSQL
    const s1 = await createInitialWatchSession({
      userId: E2E_USER_ID,
      courseId: E2E_COURSE_ID,
      lessonId: E2E_LESSON_ID,
      durationSeconds: 60,
    });
    assert.equal(s1.watchedSeconds, 0);
    assert.equal(s1.seq, 0);
    assert.ok(s1.sessionId);

    // 2. Routine refresh with sid reuses session
    const s1Reused = await createInitialWatchSession({
      userId: E2E_USER_ID,
      courseId: E2E_COURSE_ID,
      lessonId: E2E_LESSON_ID,
      durationSeconds: 60,
      requestedSessionId: s1.sessionId,
    });
    assert.equal(s1Reused.sessionId, s1.sessionId);
    assert.equal(s1Reused.seq, 0);

    // 3. Backdate last_heartbeat_at and run concurrent Promise.all heartbeats
    await pool.query(
      "UPDATE video_progress SET last_heartbeat_at = now() - interval '6 seconds' WHERE user_id = $1 AND video_id = $2",
      [E2E_USER_ID, E2E_LESSON_ID],
    );
    await new Promise((r) => setTimeout(r, 1100));

    const [hbA, hbB] = await Promise.all([
      processWatchHeartbeat({
        token: s1.token,
        userId: E2E_USER_ID,
        courseId: E2E_COURSE_ID,
        lessonId: E2E_LESSON_ID,
        isPlaying: true,
        isSeeking: false,
      }),
      processWatchHeartbeat({
        token: s1.token,
        userId: E2E_USER_ID,
        courseId: E2E_COURSE_ID,
        lessonId: E2E_LESSON_ID,
        isPlaying: true,
        isSeeking: false,
      }),
    ]);

    assert.equal(hbA.seq, 1);
    assert.equal(hbB.seq, 1);
    assert.equal(hbA.watchedSeconds, hbB.watchedSeconds);
    assert.ok(hbA.watchedSeconds >= 1 && hbA.watchedSeconds <= 3);
    assert.equal(hbA.creditedSeconds, hbB.creditedSeconds);

    const {
      rows: [dbRow],
    } = await pool.query(
      "SELECT watched_seconds, watch_seq, last_heartbeat_seq, last_heartbeat_credited_seconds FROM video_progress WHERE user_id = $1 AND video_id = $2",
      [E2E_USER_ID, E2E_LESSON_ID],
    );
    assert.equal(dbRow.watched_seconds, hbA.watchedSeconds);
    assert.equal(dbRow.watch_seq, 1);
    assert.equal(dbRow.last_heartbeat_seq, 0);
    assert.equal(dbRow.last_heartbeat_credited_seconds, hbA.creditedSeconds);

    // 4. Conflicting retry of seq=0 with different flags -> 409 CONFLICTING_HEARTBEAT
    await assert.rejects(
      () =>
        processWatchHeartbeat({
          token: s1.token,
          userId: E2E_USER_ID,
          courseId: E2E_COURSE_ID,
          lessonId: E2E_LESSON_ID,
          isPlaying: false,
          isSeeking: false,
        }),
      (err) =>
        err instanceof WatchVerificationError &&
        err.status === 409 &&
        err.code === "CONFLICTING_HEARTBEAT",
    );

    // 5. New tab without sid supersedes s1 while preserving watched_seconds
    const s2 = await createInitialWatchSession({
      userId: E2E_USER_ID,
      courseId: E2E_COURSE_ID,
      lessonId: E2E_LESSON_ID,
      durationSeconds: 60,
    });
    assert.notEqual(s2.sessionId, s1.sessionId);
    assert.equal(s2.watchedSeconds, hbA.watchedSeconds);

    await assert.rejects(
      () =>
        processWatchHeartbeat({
          token: hbA.token,
          userId: E2E_USER_ID,
          courseId: E2E_COURSE_ID,
          lessonId: E2E_LESSON_ID,
          isPlaying: true,
          isSeeking: false,
        }),
      (err) =>
        err instanceof WatchVerificationError &&
        err.status === 409 &&
        err.code === "SESSION_SUPERSEDED",
    );

    // 6. Completion eligibility is blocked while DB watched_seconds < 48
    await assert.rejects(
      () =>
        assertWatchCompletionEligible({
          token: s2.token,
          userId: E2E_USER_ID,
          courseId: E2E_COURSE_ID,
          lessonId: E2E_LESSON_ID,
        }),
      (err) => err instanceof WatchVerificationError && err.status === 403,
    );
  } finally {
    try {
      if (beforeRow) {
        // Restore the complete original row
        await pool.query(
          `INSERT INTO video_progress (
             user_id, video_id, completed, completed_at, watched_seconds,
             last_heartbeat_at, watch_session_id, watch_seq, last_heartbeat_seq,
             last_heartbeat_credited_seconds, last_heartbeat_is_playing,
             last_heartbeat_is_seeking, last_heartbeat_tick_ms,
             created_at, updated_at
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
           ON CONFLICT (user_id, video_id) DO UPDATE SET
             completed = EXCLUDED.completed,
             completed_at = EXCLUDED.completed_at,
             watched_seconds = EXCLUDED.watched_seconds,
             last_heartbeat_at = EXCLUDED.last_heartbeat_at,
             watch_session_id = EXCLUDED.watch_session_id,
             watch_seq = EXCLUDED.watch_seq,
             last_heartbeat_seq = EXCLUDED.last_heartbeat_seq,
             last_heartbeat_credited_seconds = EXCLUDED.last_heartbeat_credited_seconds,
             last_heartbeat_is_playing = EXCLUDED.last_heartbeat_is_playing,
             last_heartbeat_is_seeking = EXCLUDED.last_heartbeat_is_seeking,
             last_heartbeat_tick_ms = EXCLUDED.last_heartbeat_tick_ms,
             created_at = EXCLUDED.created_at,
             updated_at = EXCLUDED.updated_at`,
          [
            beforeRow.user_id,
            beforeRow.video_id,
            beforeRow.completed,
            beforeRow.completed_at,
            beforeRow.watched_seconds,
            beforeRow.last_heartbeat_at,
            beforeRow.watch_session_id,
            beforeRow.watch_seq,
            beforeRow.last_heartbeat_seq,
            beforeRow.last_heartbeat_credited_seconds,
            beforeRow.last_heartbeat_is_playing,
            beforeRow.last_heartbeat_is_seeking,
            beforeRow.last_heartbeat_tick_ms,
            beforeRow.created_at,
            beforeRow.updated_at,
          ],
        );
      } else {
        // Remove only the row created by the test
        await pool.query(
          "DELETE FROM video_progress WHERE user_id = $1 AND video_id = $2",
          [E2E_USER_ID, E2E_LESSON_ID],
        );
      }
    } finally {
      await lockClient
        .query("SELECT pg_advisory_unlock(hashtext($1))", [TEST_LOCK_KEY])
        .catch(() => {});
      lockClient.release();
    }
  }
});
