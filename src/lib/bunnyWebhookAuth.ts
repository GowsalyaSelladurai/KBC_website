import crypto from "node:crypto";

export function timingSafeEqualString(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, "utf8");
  const bBuf = Buffer.from(b, "utf8");
  if (aBuf.length !== bBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(aBuf, bBuf);
}

/**
 * Validates Bunny webhook secret configuration and request credentials.
 * Fails closed in production when BUNNY_WEBHOOK_SECRET is missing or empty.
 */
export function verifyBunnyWebhookAuth(params: {
  nodeEnv: string | undefined;
  configuredSecret: string;
  providedSecret: string;
}): { ok: true } | { ok: false; status: 401 | 500; error: string } {
  const secret = params.configuredSecret.trim();

  if (!secret) {
    if (params.nodeEnv === "production") {
      return {
        ok: false,
        status: 500,
        error: "Webhook authentication is not configured",
      };
    }
    return { ok: true };
  }

  const provided = params.providedSecret.trim();
  if (!provided || !timingSafeEqualString(provided, secret)) {
    return {
      ok: false,
      status: 401,
      error: "Unauthorized webhook request",
    };
  }

  return { ok: true };
}
