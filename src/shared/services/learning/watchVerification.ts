import { SignJWT, jwtVerify } from "jose";
import { jwtKey } from "@/shared/services/auth";
import { pool, tx, type Db } from "@/shared/services/db";

export const HEARTBEAT_INTERVAL_SECONDS = 10;
export const MAX_CREDIT_PER_HEARTBEAT_SECONDS = 15;
export const DEFAULT_MIN_WATCH_SECONDS = 30;
export const WATCH_COMPLETION_RATIO = 0.8;
const WATCH_TOKEN_TTL = "4h";
const WATCH_TOKEN_PURPOSE = "lesson-watch";

/**
 * Pending Stage 1 schema contract for `video_progress`:
 * - watched_seconds INTEGER NOT NULL DEFAULT 0
 * - last_heartbeat_at TIMESTAMPTZ
 * - watch_session_id TEXT
 * - watch_seq INTEGER NOT NULL DEFAULT 0
 * - last_heartbeat_seq INTEGER
 * - last_heartbeat_credited_seconds INTEGER
 * - last_heartbeat_is_playing BOOLEAN
 * - last_heartbeat_is_seeking BOOLEAN
 * - last_heartbeat_tick_ms BIGINT
 */
export class WatchVerificationError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export type WatchVerificationState = {
  token: string;
  watchedSeconds: number;
  requiredSeconds: number;
  canComplete: boolean;
  heartbeatIntervalSeconds: number;
  sessionId?: string;
  seq?: number;
};

type WatchTokenClaims = {
  purpose: string;
  uid: number;
  cid: number;
  lid: number;
  sid: string;
  seq: number;
  req: number;
  acc: number;
  iatMs: number;
  lastTickMs: number;
};

type VideoProgressRow = {
  id: number;
  completed: boolean;
  watched_seconds: number;
  last_heartbeat_at: Date | string | null;
  watch_session_id: string | null;
  watch_seq: number;
  last_heartbeat_seq: number | null;
  last_heartbeat_credited_seconds: number | null;
  last_heartbeat_is_playing: boolean | null;
  last_heartbeat_is_seeking: boolean | null;
  last_heartbeat_tick_ms: number | string | null;
  db_now_ms: number | string;
};

export function computeRequiredWatchSeconds(
  durationSeconds: number | null | undefined,
): number {
  if (
    typeof durationSeconds !== "number" ||
    !Number.isFinite(durationSeconds) ||
    durationSeconds <= 0
  ) {
    return DEFAULT_MIN_WATCH_SECONDS;
  }

  const scaled = Math.round(durationSeconds * WATCH_COMPLETION_RATIO);
  return Math.min(durationSeconds, Math.max(10, scaled));
}

async function signWatchToken(claims: WatchTokenClaims): Promise<string> {
  return new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(claims.uid))
    .setIssuedAt()
    .setExpirationTime(WATCH_TOKEN_TTL)
    .sign(jwtKey());
}

function isFinitePositiveInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function isFiniteNonNegativeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

async function runInTx<T>(db: Db, fn: (c: Db) => Promise<T>): Promise<T> {
  if (db === pool) {
    return tx((c) => fn(c));
  }
  return fn(db);
}

async function lockOrCreateVideoProgress(
  db: Db,
  userId: number,
  lessonId: number,
): Promise<VideoProgressRow> {
  await db.query(
    `INSERT INTO video_progress (
       user_id, video_id, completed, watched_seconds, watch_seq, created_at, updated_at
     )
     VALUES ($1, $2, false, 0, 0, now(), now())
     ON CONFLICT (user_id, video_id) DO NOTHING`,
    [userId, lessonId],
  );

  const {
    rows: [row],
  } = await db.query(
    `SELECT
       id,
       completed,
       watched_seconds,
       last_heartbeat_at,
       watch_session_id,
       watch_seq,
       last_heartbeat_seq,
       last_heartbeat_credited_seconds,
       last_heartbeat_is_playing,
       last_heartbeat_is_seeking,
       last_heartbeat_tick_ms,
       FLOOR(EXTRACT(EPOCH FROM clock_timestamp()) * 1000)::bigint AS db_now_ms
     FROM video_progress
     WHERE user_id = $1 AND video_id = $2
     FOR UPDATE`,
    [userId, lessonId],
  );

  if (!row) {
    throw new WatchVerificationError(
      500,
      "Unable to initialize lesson watch progress.",
    );
  }

  return row as VideoProgressRow;
}

function toEpochMs(value: Date | string | number | null | undefined): number | null {
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string" && value.trim().length > 0) {
    const asNum = Number(value);
    if (Number.isFinite(asNum)) return asNum;
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export async function createInitialWatchSession(
  params: {
    userId: number;
    courseId: number;
    lessonId: number;
    durationSeconds: number | null | undefined;
    requestedSessionId?: string | null;
  },
  db: Db = pool,
): Promise<WatchVerificationState> {
  const requiredSeconds = computeRequiredWatchSeconds(params.durationSeconds);
  const requestedSid =
    typeof params.requestedSessionId === "string" &&
    params.requestedSessionId.trim().length > 0
      ? params.requestedSessionId.trim()
      : null;

  const session = await runInTx(db, async (c) => {
    const row = await lockOrCreateVideoProgress(
      c,
      params.userId,
      params.lessonId,
    );
    const dbNowMs = toEpochMs(row.db_now_ms) ?? Date.now();

    const existingSid =
      typeof row.watch_session_id === "string" &&
      row.watch_session_id.trim().length > 0
        ? row.watch_session_id.trim()
        : null;

    const shouldReuse = Boolean(
      requestedSid && existingSid && requestedSid === existingSid,
    );

    const sid = shouldReuse && existingSid ? existingSid : crypto.randomUUID();
    const seq = shouldReuse ? Math.max(0, Number(row.watch_seq) || 0) : 0;

    if (!shouldReuse) {
      await c.query(
        `UPDATE video_progress
         SET watch_session_id = $2,
             watch_seq = 0,
             last_heartbeat_at = to_timestamp($3 / 1000.0),
             last_heartbeat_seq = NULL,
             last_heartbeat_credited_seconds = NULL,
             last_heartbeat_is_playing = NULL,
             last_heartbeat_is_seeking = NULL,
             last_heartbeat_tick_ms = NULL,
             updated_at = now()
         WHERE id = $1`,
        [row.id, sid, dbNowMs],
      );
    }

    const dbWatched = Math.max(0, Number(row.watched_seconds) || 0);
    const effectiveWatched = row.completed
      ? Math.max(dbWatched, requiredSeconds)
      : Math.min(requiredSeconds, dbWatched);

    return {
      sid,
      seq,
      dbNowMs,
      watchedSeconds: effectiveWatched,
      canComplete: row.completed || effectiveWatched >= requiredSeconds,
    };
  });

  const token = await signWatchToken({
    purpose: WATCH_TOKEN_PURPOSE,
    uid: params.userId,
    cid: params.courseId,
    lid: params.lessonId,
    sid: session.sid,
    seq: session.seq,
    req: requiredSeconds,
    acc: session.watchedSeconds,
    iatMs: session.dbNowMs,
    lastTickMs: session.dbNowMs,
  });

  return {
    token,
    watchedSeconds: session.watchedSeconds,
    requiredSeconds,
    canComplete: session.canComplete,
    heartbeatIntervalSeconds: HEARTBEAT_INTERVAL_SECONDS,
    sessionId: session.sid,
    seq: session.seq,
  };
}

export async function verifyWatchToken(params: {
  token: unknown;
  expectedUserId: number;
  expectedCourseId: number;
  expectedLessonId: number;
}): Promise<WatchTokenClaims> {
  if (typeof params.token !== "string" || params.token.trim().length === 0) {
    throw new WatchVerificationError(400, "Watch verification token is required.");
  }

  let payload: Record<string, unknown>;
  try {
    const verified = await jwtVerify(params.token.trim(), jwtKey(), {
      algorithms: ["HS256"],
    });
    payload = verified.payload as Record<string, unknown>;
  } catch {
    throw new WatchVerificationError(
      401,
      "Watch verification token is invalid or expired. Please reload the lesson.",
      "WATCH_TOKEN_EXPIRED",
    );
  }

  if (
    payload.purpose !== WATCH_TOKEN_PURPOSE ||
    !isFinitePositiveInt(payload.uid) ||
    !isFinitePositiveInt(payload.cid) ||
    !isFinitePositiveInt(payload.lid) ||
    typeof payload.sid !== "string" ||
    payload.sid.trim().length === 0 ||
    !isFiniteNonNegativeInt(payload.seq) ||
    !isFinitePositiveInt(payload.req) ||
    !isFiniteNonNegativeInt(payload.acc) ||
    !isFinitePositiveInt(payload.iatMs) ||
    !isFinitePositiveInt(payload.lastTickMs)
  ) {
    throw new WatchVerificationError(
      401,
      "Watch verification token payload is invalid.",
      "WATCH_TOKEN_INVALID",
    );
  }

  if (
    payload.uid !== params.expectedUserId ||
    payload.cid !== params.expectedCourseId ||
    payload.lid !== params.expectedLessonId
  ) {
    throw new WatchVerificationError(
      403,
      "Watch verification token does not match this user, course, or lesson.",
    );
  }

  return {
    purpose: payload.purpose,
    uid: payload.uid,
    cid: payload.cid,
    lid: payload.lid,
    sid: payload.sid,
    seq: payload.seq,
    req: payload.req,
    acc: payload.acc,
    iatMs: payload.iatMs,
    lastTickMs: payload.lastTickMs,
  };
}

export async function processWatchHeartbeat(
  params: {
    token: unknown;
    userId: number;
    courseId: number;
    lessonId: number;
    isPlaying: boolean;
    isSeeking: boolean;
  },
  db: Db = pool,
): Promise<WatchVerificationState & { creditedSeconds: number }> {
  const claims = await verifyWatchToken({
    token: params.token,
    expectedUserId: params.userId,
    expectedCourseId: params.courseId,
    expectedLessonId: params.lessonId,
  });

  const outcome = await runInTx(db, async (c) => {
    const row = await lockOrCreateVideoProgress(
      c,
      params.userId,
      params.lessonId,
    );
    const dbNowMs = toEpochMs(row.db_now_ms) ?? Date.now();

    if (!row.watch_session_id || row.watch_session_id !== claims.sid) {
      throw new WatchVerificationError(
        409,
        "A newer playback session is active for this lesson. Please reload.",
        "SESSION_SUPERSEDED",
      );
    }

    const currentSeq = Math.max(0, Number(row.watch_seq) || 0);
    const dbWatched = Math.max(0, Number(row.watched_seconds) || 0);

    // Idempotent retry of the immediately preceding accepted sequence.
    if (
      row.last_heartbeat_seq !== null &&
      claims.seq === Number(row.last_heartbeat_seq)
    ) {
      const sameFlags =
        row.last_heartbeat_is_playing === params.isPlaying &&
        row.last_heartbeat_is_seeking === params.isSeeking;

      if (!sameFlags) {
        throw new WatchVerificationError(
          409,
          "Conflicting watch heartbeat for an already processed sequence.",
          "CONFLICTING_HEARTBEAT",
        );
      }

      const cachedTickMs =
        toEpochMs(row.last_heartbeat_tick_ms) ?? dbNowMs;
      const effectiveWatched = row.completed
        ? Math.max(dbWatched, claims.req)
        : Math.min(claims.req, dbWatched);

      return {
        watchedSeconds: effectiveWatched,
        creditedSeconds: Math.max(
          0,
          Number(row.last_heartbeat_credited_seconds) || 0,
        ),
        canComplete: row.completed || effectiveWatched >= claims.req,
        nextSeq: currentSeq,
        tickMs: cachedTickMs,
      };
    }

    if (claims.seq !== currentSeq) {
      throw new WatchVerificationError(
        409,
        "Stale watch heartbeat ignored.",
        "STALE_HEARTBEAT",
      );
    }

    const lastDbHeartbeatMs =
      toEpochMs(row.last_heartbeat_at) ?? claims.lastTickMs;
    const dbElapsedSeconds = Math.max(
      0,
      Math.floor((dbNowMs - lastDbHeartbeatMs) / 1000),
    );
    const tokenElapsedSeconds = Math.max(
      0,
      Math.floor((dbNowMs - claims.lastTickMs) / 1000),
    );

    const creditedSeconds =
      params.isPlaying && !params.isSeeking
        ? Math.min(
            dbElapsedSeconds,
            tokenElapsedSeconds,
            MAX_CREDIT_PER_HEARTBEAT_SECONDS,
          )
        : 0;

    const nextWatchedSeconds = row.completed
      ? Math.max(dbWatched, claims.req)
      : Math.min(claims.req, dbWatched + creditedSeconds);
    const nextSeq = currentSeq + 1;

    await c.query(
      `UPDATE video_progress
       SET watched_seconds = $2,
           watch_seq = $3,
           last_heartbeat_at = to_timestamp($8 / 1000.0),
           last_heartbeat_seq = $4,
           last_heartbeat_credited_seconds = $5,
           last_heartbeat_is_playing = $6,
           last_heartbeat_is_seeking = $7,
           last_heartbeat_tick_ms = $8,
           updated_at = now()
       WHERE id = $1`,
      [
        row.id,
        nextWatchedSeconds,
        nextSeq,
        claims.seq,
        creditedSeconds,
        params.isPlaying,
        params.isSeeking,
        dbNowMs,
      ],
    );

    return {
      watchedSeconds: nextWatchedSeconds,
      creditedSeconds,
      canComplete: row.completed || nextWatchedSeconds >= claims.req,
      nextSeq,
      tickMs: dbNowMs,
    };
  });

  const nextToken = await signWatchToken({
    ...claims,
    seq: outcome.nextSeq,
    acc: outcome.watchedSeconds,
    lastTickMs: outcome.tickMs,
  });

  return {
    token: nextToken,
    watchedSeconds: outcome.watchedSeconds,
    requiredSeconds: claims.req,
    canComplete: outcome.canComplete,
    creditedSeconds: outcome.creditedSeconds,
    heartbeatIntervalSeconds: HEARTBEAT_INTERVAL_SECONDS,
    sessionId: claims.sid,
    seq: outcome.nextSeq,
  };
}

export async function assertWatchCompletionEligible(
  params: {
    token: unknown;
    userId: number;
    courseId: number;
    lessonId: number;
  },
  db: Db = pool,
): Promise<WatchTokenClaims> {
  const claims = await verifyWatchToken({
    token: params.token,
    expectedUserId: params.userId,
    expectedCourseId: params.courseId,
    expectedLessonId: params.lessonId,
  });

  const {
    rows: [row],
  } = await db.query(
    `SELECT completed, watched_seconds, watch_session_id
     FROM video_progress
     WHERE user_id = $1 AND video_id = $2
     LIMIT 1`,
    [params.userId, params.lessonId],
  );

  const dbWatched = row ? Math.max(0, Number(row.watched_seconds) || 0) : 0;
  const isCompleted = Boolean(row?.completed);

  if (!isCompleted && row?.watch_session_id && row.watch_session_id !== claims.sid) {
    throw new WatchVerificationError(
      409,
      "A newer playback session is active for this lesson. Please reload.",
      "SESSION_SUPERSEDED",
    );
  }

  if (!isCompleted && dbWatched < claims.req) {
    throw new WatchVerificationError(
      403,
      `Please watch at least ${claims.req}s of this lesson before marking it complete (${dbWatched}s verified).`,
    );
  }

  return claims;
}
