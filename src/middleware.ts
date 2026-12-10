import { NextRequest, NextResponse } from "next/server";
import {
  PRIVATE_NO_STORE_HEADERS,
  verifySameOriginRequest,
} from "@/shared/utils/csrf";

function isExcludedPath(pathname: string): boolean {
  return (
    pathname.startsWith("/api/live") ||
    pathname === "/api/chat" ||
    pathname.startsWith("/api/chat/") ||
    pathname.startsWith("/api/webhooks/")
  );
}

function isPrivateAuthenticatedGet(
  pathname: string,
  method: string,
): boolean {
  if (method !== "GET") return false;
  if (pathname === "/api/auth/me") return true;
  if (pathname.startsWith("/api/learning/")) return true;
  if (pathname.startsWith("/api/student/certificates")) return true;
  if (
    pathname.startsWith("/api/admin/") &&
    !/^\/api\/admin\/videos\/[^/]+\/thumbnail$/.test(pathname)
  ) {
    return true;
  }
  return false;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isExcludedPath(pathname)) {
    return NextResponse.next();
  }

  const csrfFailure = verifySameOriginRequest(request);
  if (csrfFailure) {
    return csrfFailure;
  }

  const response = NextResponse.next();
  if (isPrivateAuthenticatedGet(pathname, request.method.toUpperCase())) {
    response.headers.set(
      "Cache-Control",
      PRIVATE_NO_STORE_HEADERS["Cache-Control"],
    );
  }
  return response;
}

export const config = {
  matcher: ["/api/:path*"],
};
