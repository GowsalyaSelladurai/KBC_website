import { HttpError } from "@/shared/utils/api";

function isLocalhostHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "::1" ||
    lower === "[::1]"
  );
}

/**
 * Resolves the canonical public application origin for generating external links (e.g. WhatsApp activation links).
 * Never trusts arbitrary Host or x-forwarded-host headers and never falls back to localhost in production.
 */
export function getCanonicalAppOrigin(req: Request): string {
  const isProd = process.env.NODE_ENV === "production";
  const configured =
    process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim();

  if (configured) {
    let parsed: URL;
    try {
      parsed = new URL(configured);
    } catch {
      throw new HttpError(
        500,
        "Public application URL configuration (APP_URL / NEXT_PUBLIC_APP_URL) is invalid.",
        "APP_URL_INVALID",
      );
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new HttpError(
        500,
        "Public application URL must use http or https.",
        "APP_URL_INVALID",
      );
    }

    if (isProd && isLocalhostHostname(parsed.hostname)) {
      throw new HttpError(
        500,
        "Public application URL cannot point to localhost in production.",
        "APP_URL_INVALID",
      );
    }

    return parsed.origin;
  }

  if (isProd) {
    throw new HttpError(
      500,
      "Public application URL is not configured. Set APP_URL or NEXT_PUBLIC_APP_URL.",
      "APP_URL_MISSING",
    );
  }

  const reqUrl = new URL(req.url);
  return reqUrl.origin;
}
