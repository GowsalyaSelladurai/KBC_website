import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const jiti = require("jiti")(import.meta.url, {
  alias: { "@": path.resolve(process.cwd(), "src") },
});

const {
  extractBunnyDurationSeconds,
  syncLessonWithBunny,
  reconcileReadyLessonDurations,
} = jiti("@/shared/services/bunny");
const {
  computeRequiredWatchSeconds,
  createInitialWatchSession,
  assertWatchCompletionEligible,
  WatchVerificationError,
} = jiti("@/shared/services/learning/watchVerification");
const { prisma } = jiti("@/shared/services/prisma");

test("extractBunnyDurationSeconds handles valid, sub-second, zero, negative, and missing values safely", () => {
  assert.equal(extractBunnyDurationSeconds({ length: 20.4 }, null), 20);
  assert.equal(extractBunnyDurationSeconds({ length: 0.4 }, null), 1);
  assert.equal(extractBunnyDurationSeconds({ length: 0 }, 45), 45);
  assert.equal(extractBunnyDurationSeconds({ length: -10 }, 45), 45);
  assert.equal(extractBunnyDurationSeconds({ length: Number.NaN }, 45), 45);
  assert.equal(extractBunnyDurationSeconds(null, 45), 45);
});

test("syncLessonWithBunny handles PROCESSING -> READY, READY missing-duration backfill, and temporary API failure + retry", async () => {
  const updates = [];
  const updateLesson = async (lessonId, data) => {
    updates.push({ lessonId, data });
  };

  // 1. New upload PROCESSING with length=0 preserves null duration
  const processingRes = await syncLessonWithBunny(
    { id: 901, bunnyVideoId: "vid-1", videoStatus: "PROCESSING", durationSeconds: null },
    {
      deps: {
        getVideo: async () => ({ guid: "vid-1", status: 2, length: 0 }),
        updateLesson,
      },
    },
  );
  assert.equal(processingRes.videoStatus, "PROCESSING");
  assert.equal(processingRes.durationSeconds, null);
  assert.equal(processingRes.updated, false);

  // 2. Temporary Bunny API failure preserves existing status and duration
  const failedRes = await syncLessonWithBunny(
    { id: 901, bunnyVideoId: "vid-1", videoStatus: "PROCESSING", durationSeconds: 30 },
    {
      deps: {
        getVideo: async () => {
          throw new Error("Bunny 503");
        },
        updateLesson,
      },
    },
  );
  assert.equal(failedRes.syncFailed, true);
  assert.equal(failedRes.videoStatus, "PROCESSING");
  assert.equal(failedRes.durationSeconds, 30);

  // 3. Retry succeeds when Bunny marks READY (status=4) with length=20
  const readyRes = await syncLessonWithBunny(
    { id: 901, bunnyVideoId: "vid-1", videoStatus: "PROCESSING", durationSeconds: null },
    {
      deps: {
        getVideo: async () => ({ guid: "vid-1", status: 4, length: 20 }),
        updateLesson,
      },
    },
  );
  assert.equal(readyRes.videoStatus, "READY");
  assert.equal(readyRes.durationSeconds, 20);
  assert.equal(readyRes.updated, true);

  // 4. READY lesson with missing duration (null) auto-backfills without force
  const backfillRes = await syncLessonWithBunny(
    { id: 902, bunnyVideoId: "vid-2", videoStatus: "READY", durationSeconds: null },
    {
      deps: {
        getVideo: async () => ({ guid: "vid-2", status: 4, length: 125 }),
        updateLesson,
      },
    },
  );
  assert.equal(backfillRes.durationSeconds, 125);
  assert.equal(backfillRes.updated, true);

  // 5. READY lesson with valid duration does not call Bunny unless forced
  let called = false;
  const skippedRes = await syncLessonWithBunny(
    { id: 903, bunnyVideoId: "vid-3", videoStatus: "READY", durationSeconds: 20 },
    {
      deps: {
        getVideo: async () => {
          called = true;
          return null;
        },
        updateLesson,
      },
    },
  );
  assert.equal(called, false);
  assert.equal(skippedRes.updated, false);
});

test("short-video and long-video watch thresholds & completion enforcement after duration sync", async () => {
  // Short videos: 9s -> 9s, 20s -> 16s; Long video: 600s -> 480s
  assert.equal(computeRequiredWatchSeconds(9), 9);
  assert.equal(computeRequiredWatchSeconds(20), 16);
  assert.equal(computeRequiredWatchSeconds(600), 480);

  // Mock DB: student watched 12s while incorrect shorter duration (10s) was stored,
  // then duration is corrected to 60s (requires 48s) -> cannot complete prematurely.
  const row = {
    id: 1,
    completed: false,
    watched_seconds: 12,
    watch_session_id: "sid-1",
    watch_seq: 1,
    last_heartbeat_at: new Date(),
    last_heartbeat_seq: 0,
    last_heartbeat_credited_seconds: 12,
    last_heartbeat_is_playing: true,
    last_heartbeat_is_seeking: false,
    last_heartbeat_tick_ms: Date.now(),
    db_now_ms: Date.now(),
  };
  const mockDb = {
    async query(sql) {
      const n = sql.replace(/\s+/g, " ").trim();
      if (n.startsWith("INSERT INTO")) return { rows: [] };
      if (n.includes("FOR UPDATE")) return { rows: [{ ...row }] };
      if (n.startsWith("SELECT completed, watched_seconds")) return { rows: [{ ...row }] };
      return { rows: [] };
    },
  };

  const sessionLonger = await createInitialWatchSession(
    {
      userId: 25,
      courseId: 7,
      lessonId: 3,
      durationSeconds: 60,
      requestedSessionId: "sid-1",
    },
    mockDb,
  );
  assert.equal(sessionLonger.requiredSeconds, 48);
  assert.equal(sessionLonger.canComplete, false);
  await assert.rejects(
    () =>
      assertWatchCompletionEligible(
        { token: sessionLonger.token, userId: 25, courseId: 7, lessonId: 3 },
        mockDb,
      ),
    (err) => err instanceof WatchVerificationError && err.status === 403,
  );
});

test("isolated E2E lesson 3 reconciliation against kbc_academy + Bunny Stream", async () => {
  const dry = await reconcileReadyLessonDurations({ lessonIds: [3], dryRun: true });
  assert.equal(dry.length, 1);
  assert.equal(dry[0].lessonId, 3);
  assert.equal(dry[0].bunnyDurationSeconds, 20);

  // Reconcile only isolated E2E lesson 3 in kbc_academy
  const reconciled = await reconcileReadyLessonDurations({ lessonIds: [3] });
  assert.equal(reconciled.length, 1);
  assert.equal(reconciled[0].bunnyDurationSeconds, 20);
  assert.equal(reconciled[0].syncFailed, false);

  const dbLesson = await prisma.lesson.findUnique({
    where: { id: 3 },
    select: { durationSeconds: true },
  });
  assert.equal(dbLesson?.durationSeconds, 20);
});
