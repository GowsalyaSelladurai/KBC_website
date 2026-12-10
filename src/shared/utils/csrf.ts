import { NextResponse } from "next/server";
import { getCanonicalAppOrigin } from "@/shared/utils/appOrigin";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export const PRIVATE_NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store",
} as const;

function isLoopbackHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === "localhost" || lower === "127.0.0.1";
}

/**
 * Validates the `Origin` header on state-changing requests (non-GET/HEAD/OPTIONS)
 * against the canonical application origin.
 *
 * - Missing `Origin` is allowed so legitimate non-browser/server callers work.
 * - Arbitrary `Referer` or `x-forwarded-host` headers are never trusted.
 * - For local `next start` testing on `http://localhost:<port>` or
 *   `http://127.0.0.1:<port>`, compares same-origin loopback requests against
 *   the actual request origin while keeping non-localhost production fail-closed.
 * - Returns a 403 NextResponse when the Origin is invalid or untrusted, or null when allowed.
 */
export function verifySameOriginRequest(req: Request): NextResponse | null {
  const method = req.method.toUpperCase();
  if (SAFE_METHODS.has(method)) {
    return null;
  }

  const originHeader = req.headers.get("origin");
  if (originHeader === null) {
    return null;
  }

  const trimmedOrigin = originHeader.trim();
  if (!trimmedOrigin || trimmedOrigin.toLowerCase() === "null") {
    return NextResponse.json(
      { error: "Cross-origin request forbidden" },
      { status: 403 },
    );
  }

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(trimmedOrigin);
  } catch {
    return NextResponse.json(
      { error: "Cross-origin request forbidden" },
      { status: 403 },
    );
  }

  if (parsedOrigin.protocol !== "http:" && parsedOrigin.protocol !== "https:") {
    return NextResponse.json(
      { error: "Cross-origin request forbidden" },
      { status: 403 },
    );
  }

  try {
    const reqUrl = new URL(req.url);
    if (
      isLoopbackHostname(reqUrl.hostname) &&
      isLoopbackHostname(parsedOrigin.hostname) &&
      parsedOrigin.origin === reqUrl.origin
    ) {
      return null;
    }
  } catch {
    // Fall through to canonical origin check.
  }

  let expectedOrigin: string;
  try {
    expectedOrigin = getCanonicalAppOrigin(req);
  } catch {
    return NextResponse.json(
      { error: "Cross-origin request forbidden" },
      { status: 403 },
    );
  }

  if (parsedOrigin.origin !== expectedOrigin) {
    return NextResponse.json(
      { error: "Cross-origin request forbidden" },
      { status: 403 },
    );
  }

  return null;
}
