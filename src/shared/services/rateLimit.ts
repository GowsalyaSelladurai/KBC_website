export type RateLimitResult = {
  allowed: boolean;
  retryAfterSeconds: number;
};

export type LockoutResult = {
  locked: boolean;
  retryAfterSeconds: number;
};

export type FailurePolicy = {
  threshold: number;
  windowMs: number;
  baseLockoutMs: number;
  maxLockoutMs: number;
};

/**
 * Pluggable storage contract for single-instance in-memory or future
 * multi-instance shared rate-limit stores (e.g., Redis / PostgreSQL).
 * Existing synchronous helpers remain the primary API for single-node deployments.
 */
export interface RateLimitStore {
  checkRateLimit(key: string, limit: number, windowMs: number): RateLimitResult;
  checkLockout(key: string): LockoutResult;
  recordFailure(key: string, options: FailurePolicy): LockoutResult;
  clearFailures(key: string): void;
}

type Bucket = { count: number; resetAt: number };
type FailureRecord = {
  failures: number;
  windowResetAt: number;
  lockedUntil: number;
};

const MAX_BUCKETS = 10_000;

const globalForRateLimit = globalThis as unknown as {
  __kbcRateLimit?: Map<string, Bucket>;
  __kbcFailureLimit?: Map<string, FailureRecord>;
};

const buckets =
  globalForRateLimit.__kbcRateLimit ??
  (globalForRateLimit.__kbcRateLimit = new Map<string, Bucket>());

const failureRecords =
  globalForRateLimit.__kbcFailureLimit ??
  (globalForRateLimit.__kbcFailureLimit = new Map<string, FailureRecord>());

function pruneExpiredBuckets(now: number) {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [k, v] of buckets) {
    if (v.resetAt <= now) {
      buckets.delete(k);
    }
  }
  while (buckets.size >= MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (!oldestKey) break;
    buckets.delete(oldestKey);
  }
}

function pruneExpiredFailures(now: number) {
  if (failureRecords.size < MAX_BUCKETS) return;
  for (const [k, v] of failureRecords) {
    if (v.windowResetAt <= now && v.lockedUntil <= now) {
      failureRecords.delete(k);
    }
  }
  while (failureRecords.size >= MAX_BUCKETS) {
    const oldestKey = failureRecords.keys().next().value;
    if (!oldestKey) break;
    failureRecords.delete(oldestKey);
  }
}

export const inMemoryRateLimitStore: RateLimitStore = {
  checkRateLimit(key, limit, windowMs) {
    const now = Date.now();
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      pruneExpiredBuckets(now);
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return { allowed: true, retryAfterSeconds: 0 };
    }

    if (existing.count >= limit) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((existing.resetAt - now) / 1000),
        ),
      };
    }

    existing.count += 1;
    return { allowed: true, retryAfterSeconds: 0 };
  },

  checkLockout(key) {
    const now = Date.now();
    const rec = failureRecords.get(key);
    if (!rec) return { locked: false, retryAfterSeconds: 0 };
    if (rec.lockedUntil > now) {
      return {
        locked: true,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((rec.lockedUntil - now) / 1000),
        ),
      };
    }
    if (rec.windowResetAt <= now) {
      failureRecords.delete(key);
    }
    return { locked: false, retryAfterSeconds: 0 };
  },

  recordFailure(key, options) {
    const now = Date.now();
    const existing = failureRecords.get(key);

    let rec: FailureRecord;
    if (
      !existing ||
      (existing.windowResetAt <= now && existing.lockedUntil <= now)
    ) {
      pruneExpiredFailures(now);
      rec = {
        failures: 1,
        windowResetAt: now + options.windowMs,
        lockedUntil: 0,
      };
    } else {
      rec = existing;
      rec.failures += 1;
      rec.windowResetAt = now + options.windowMs;
    }

    if (rec.failures >= options.threshold) {
      const step = rec.failures - options.threshold;
      const lockoutMs = Math.min(
        options.maxLockoutMs,
        options.baseLockoutMs * Math.pow(2, step),
      );
      rec.lockedUntil = now + lockoutMs;
    }

    failureRecords.set(key, rec);

    if (rec.lockedUntil > now) {
      return {
        locked: true,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((rec.lockedUntil - now) / 1000),
        ),
      };
    }
    return { locked: false, retryAfterSeconds: 0 };
  },

  clearFailures(key) {
    failureRecords.delete(key);
  },
};

let activeStore: RateLimitStore = inMemoryRateLimitStore;

export function setRateLimitStore(store: RateLimitStore): void {
  activeStore = store;
}

export function getRateLimitStore(): RateLimitStore {
  return activeStore;
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  return activeStore.checkRateLimit(key, limit, windowMs);
}

export function checkLockout(key: string): LockoutResult {
  return activeStore.checkLockout(key);
}

export function recordFailure(
  key: string,
  options: FailurePolicy,
): LockoutResult {
  return activeStore.recordFailure(key, options);
}

export function clearFailures(key: string): void {
  activeStore.clearFailures(key);
}

export function rateLimitHeaders(retryAfterSeconds: number): Record<string, string> {
  return { "Retry-After": String(Math.max(1, retryAfterSeconds)) };
}

function isValidIp(value: string): boolean {
  if (!value || value.length > 45) return false;
  // IPv4
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(value)) {
    return value.split(".").every((octet) => Number(octet) <= 255);
  }
  // IPv6 (contains at least two colons and only hex/colons/dots)
  return /^[0-9a-fA-F:]+(?:\.\d{1,3}){0,3}$/.test(value) && value.includes(":");
}

/**
 * Extracts client IP without trusting arbitrary client-spoofable headers.
 * - `x-real-ip` is trusted ONLY when `TRUST_X_REAL_IP === "true"`.
 * - `x-forwarded-for` reads the rightmost proxy-appended IP according to
 *   `TRUSTED_PROXY_HOPS` (default 1; set to 0 when directly exposed without a proxy).
 */
export function getClientIp(req: Request): string {
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (process.env.TRUST_X_REAL_IP === "true" && realIp && isValidIp(realIp)) {
    return realIp;
  }

  const parsedHops = Number.parseInt(
    process.env.TRUSTED_PROXY_HOPS ?? "1",
    10,
  );
  const trustedHops =
    Number.isFinite(parsedHops) && parsedHops >= 0 ? parsedHops : 1;

  if (trustedHops > 0) {
    const forwarded = req.headers.get("x-forwarded-for");
    if (forwarded) {
      const ips = forwarded
        .split(",")
        .map((part) => part.trim())
        .filter(isValidIp);
      if (ips.length > 0) {
        const idx = Math.max(0, ips.length - trustedHops);
        return ips[idx];
      }
    }
  }

  return "unknown";
}
