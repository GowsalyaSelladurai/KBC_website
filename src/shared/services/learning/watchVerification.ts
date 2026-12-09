import { SignJWT, jwtVerify } from "jose";
import { jwtKey } from "@/shared/services/auth";

export const HEARTBEAT_INTERVAL_SECONDS = 10;
export const MAX_CREDIT_PER_HEARTBEAT_SECONDS = 15;
export const DEFAULT_MIN_WATCH_SECONDS = 30;
export const WATCH_COMPLETION_RATIO = 0.8;
const WATCH_TOKEN_TTL = "4h";
const WATCH_TOKEN_PURPOSE = "lesson-watch";

export class WatchVerificationError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type WatchVerificationState = {
  token: string;
  watchedSeconds: number;
  requiredSeconds: number;
  canComplete: boolean;
  heartbeatIntervalSeconds: number;
};

type WatchTokenClaims = {
  purpose: string;
  uid: number;
  cid: number;
  lid: number;
  sid: string;
  req: number;
  acc: number;
  iatMs: number;
  lastTickMs: number;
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

export async function createInitialWatchSession(params: {
  userId: number;
  courseId: number;
  lessonId: number;
  durationSeconds: number | null | undefined;
}): Promise<WatchVerificationState> {
  const requiredSeconds = computeRequiredWatchSeconds(params.durationSeconds);
  const nowMs = Date.now();
  const token = await signWatchToken({
    purpose: WATCH_TOKEN_PURPOSE,
    uid: params.userId,
    cid: params.courseId,
    lid: params.lessonId,
    sid: crypto.randomUUID(),
    req: requiredSeconds,
    acc: 0,
    iatMs: nowMs,
    lastTickMs: nowMs,
  });

  return {
    token,
    watchedSeconds: 0,
    requiredSeconds,
    canComplete: false,
    heartbeatIntervalSeconds: HEARTBEAT_INTERVAL_SECONDS,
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
    );
  }

  if (
    payload.purpose !== WATCH_TOKEN_PURPOSE ||
    !isFinitePositiveInt(payload.uid) ||
    !isFinitePositiveInt(payload.cid) ||
    !isFinitePositiveInt(payload.lid) ||
    typeof payload.sid !== "string" ||
    payload.sid.trim().length === 0 ||
    !isFinitePositiveInt(payload.req) ||
    !isFiniteNonNegativeInt(payload.acc) ||
    !isFinitePositiveInt(payload.iatMs) ||
    !isFinitePositiveInt(payload.lastTickMs)
  ) {
    throw new WatchVerificationError(
      401,
      "Watch verification token payload is invalid.",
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
    req: payload.req,
    acc: payload.acc,
    iatMs: payload.iatMs,
    lastTickMs: payload.lastTickMs,
  };
}

export async function processWatchHeartbeat(params: {
  token: unknown;
  userId: number;
  courseId: number;
  lessonId: number;
  isPlaying: boolean;
  isSeeking: boolean;
}): Promise<WatchVerificationState & { creditedSeconds: number }> {
  const claims = await verifyWatchToken({
    token: params.token,
    expectedUserId: params.userId,
    expectedCourseId: params.courseId,
    expectedLessonId: params.lessonId,
  });

  const nowMs = Date.now();
  const rawElapsedSeconds = Math.max(
    0,
    Math.floor((nowMs - claims.lastTickMs) / 1000),
  );

  // Only credit elapsed wall-clock time while actively playing and not seeking.
  // Advancing lastTickMs even when paused/seeking prevents deferred idle-time claims.
  const creditedSeconds =
    params.isPlaying && !params.isSeeking
      ? Math.min(rawElapsedSeconds, MAX_CREDIT_PER_HEARTBEAT_SECONDS)
      : 0;

  const nextWatchedSeconds = Math.min(
    claims.req,
    claims.acc + creditedSeconds,
  );

  const nextToken = await signWatchToken({
    ...claims,
    acc: nextWatchedSeconds,
    lastTickMs: nowMs,
  });

  return {
    token: nextToken,
    watchedSeconds: nextWatchedSeconds,
    requiredSeconds: claims.req,
    canComplete: nextWatchedSeconds >= claims.req,
    creditedSeconds,
    heartbeatIntervalSeconds: HEARTBEAT_INTERVAL_SECONDS,
  };
}

export async function assertWatchCompletionEligible(params: {
  token: unknown;
  userId: number;
  courseId: number;
  lessonId: number;
}): Promise<WatchTokenClaims> {
  const claims = await verifyWatchToken({
    token: params.token,
    expectedUserId: params.userId,
    expectedCourseId: params.courseId,
    expectedLessonId: params.lessonId,
  });

  if (claims.acc < claims.req) {
    throw new WatchVerificationError(
      403,
      `Please watch at least ${claims.req}s of this lesson before marking it complete (${claims.acc}s verified).`,
    );
  }

  return claims;
}
