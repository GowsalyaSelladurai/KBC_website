/** Pure helper (no env/DB) so the embed-token expiry rule can be unit-tested. */
export const DEFAULT_EMBED_TOKEN_TTL_SECONDS = 3600;

export function computeEmbedTokenExpiry(params: {
  nowSec: number;
  ttlSeconds?: number;
  maxExpiresAt?: Date | null;
}): number {
  const ttl = Math.max(
    60,
    Math.floor(params.ttlSeconds ?? DEFAULT_EMBED_TOKEN_TTL_SECONDS),
  );
  let expires = params.nowSec + ttl;

  if (params.maxExpiresAt instanceof Date) {
    const maxSec = Math.floor(params.maxExpiresAt.getTime() / 1000);
    if (Number.isFinite(maxSec)) {
      // Never outlive the enrollment, even when it ends in under a minute.
      expires = Math.min(expires, maxSec);
    }
  }
  return expires;
}