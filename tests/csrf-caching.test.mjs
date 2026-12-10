import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const jiti = require("jiti")(import.meta.url, {
  alias: { "@": path.resolve(process.cwd(), "src") },
});

const { NextRequest } = jiti("next/server");
const { verifySameOriginRequest } = jiti("@/shared/utils/csrf");
const { middleware } = jiti("@/middleware");
const { POST: loginPost } = jiti("@/shared/api/auth/login/route");

test("verifySameOriginRequest allows safe methods, missing Origin, and matching Origin", () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevAppUrl = process.env.APP_URL;

  try {
    process.env.NODE_ENV = "production";
    process.env.APP_URL = "https://academy.example.com";

    // Safe methods allowed even with another origin
    assert.equal(
      verifySameOriginRequest(
        new Request("https://academy.example.com/api/auth/me", {
          method: "GET",
          headers: { origin: "https://evil.example" },
        }),
      ),
      null,
    );

    // Missing Origin allowed for non-browser/server callers
    assert.equal(
      verifySameOriginRequest(
        new Request("https://academy.example.com/api/auth/login", {
          method: "POST",
        }),
      ),
      null,
    );

    // Same-origin state-changing methods allowed
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      assert.equal(
        verifySameOriginRequest(
          new Request("https://academy.example.com/api/admin/courses", {
            method,
            headers: { origin: "https://academy.example.com" },
          }),
        ),
        null,
      );
    }
  } finally {
    process.env.NODE_ENV = prevNodeEnv;
    if (prevAppUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = prevAppUrl;
  }
});

test("verifySameOriginRequest rejects cross-origin, null, invalid Origin, and ignores spoofed Referer/Forwarded-Host", async () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevAppUrl = process.env.APP_URL;

  try {
    process.env.NODE_ENV = "production";
    process.env.APP_URL = "https://academy.example.com";

    for (const method of ["POST", "PATCH", "PUT", "DELETE"]) {
      const res = verifySameOriginRequest(
        new Request("https://academy.example.com/api/admin/courses/1", {
          method,
          headers: {
            origin: "https://evil.example",
            referer: "https://academy.example.com/admin",
            "x-forwarded-host": "evil.example",
          },
        }),
      );
      assert.ok(res);
      assert.equal(res.status, 403);
    }

    for (const badOrigin of ["null", "not-a-valid-url", "ftp://academy.example.com", ""]) {
      const res = verifySameOriginRequest(
        new Request("https://academy.example.com/api/auth/logout", {
          method: "POST",
          headers: { origin: badOrigin },
        }),
      );
      assert.ok(res);
      assert.equal(res.status, 403);
    }
  } finally {
    process.env.NODE_ENV = prevNodeEnv;
    if (prevAppUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = prevAppUrl;
  }
});

test("route()-wrapped handler enforces Origin check on cross-origin POST", async () => {
  const res = await loginPost(
    new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        origin: "https://attacker.example",
      },
      body: JSON.stringify({
        identifier: "student@example.com",
        password: "Password123",
        expectedRole: "student",
      }),
    }),
    {},
  );
  assert.equal(res.status, 403);
  const body = await res.json();
  assert.equal(body.error, "Cross-origin request forbidden");
});

test("middleware sets Cache-Control: private, no-store on authenticated GETs and skips excluded/public routes", () => {
  const privatePaths = [
    "/api/auth/me",
    "/api/admin/enrollment-requests",
    "/api/learning/courses/1/progress",
    "/api/student/certificates/item/2/download",
  ];
  for (const p of privatePaths) {
    const res = middleware(new NextRequest(`http://localhost:3000${p}`, { method: "GET" }));
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("Cache-Control"), "private, no-store");
  }

  const nonPrivatePaths = [
    "/api/admin/videos/123/thumbnail",
    "/api/enrollment-requests/courses",
    "/api/live/abc/token",
    "/api/chat",
    "/api/webhooks/bunny",
  ];
  for (const p of nonPrivatePaths) {
    const res = middleware(new NextRequest(`http://localhost:3000${p}`, { method: "GET" }));
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("Cache-Control"), null);
  }

  // Excluded webhook POST with external origin is not blocked by middleware
  const webhookPost = middleware(
    new NextRequest("http://localhost:3000/api/webhooks/bunny", {
      method: "POST",
      headers: { origin: "https://video.bunnycdn.com" },
    }),
  );
  assert.equal(webhookPost.status, 200);
});

test("verifySameOriginRequest allows local next start localhost/127.0.0.1 same-origin while keeping non-local prod fail-closed", () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevAppUrl = process.env.APP_URL;
  const prevPubUrl = process.env.NEXT_PUBLIC_APP_URL;

  try {
    process.env.NODE_ENV = "production";
    delete process.env.APP_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;

    // Same-origin localhost allowed in production mode (next start)
    assert.equal(
      verifySameOriginRequest(
        new Request("http://localhost:3000/api/auth/login", {
          method: "POST",
          headers: { origin: "http://localhost:3000" },
        }),
      ),
      null,
    );

    // Same-origin 127.0.0.1 allowed in production mode
    assert.equal(
      verifySameOriginRequest(
        new Request("http://127.0.0.1:3000/api/auth/login", {
          method: "POST",
          headers: { origin: "http://127.0.0.1:3000" },
        }),
      ),
      null,
    );

    // Mismatched loopback origins rejected (127.0.0.1 vs localhost, different port, or external)
    for (const [reqUrl, origin] of [
      ["http://localhost:3000/api/auth/login", "http://127.0.0.1:3000"],
      ["http://localhost:3000/api/auth/login", "http://localhost:3001"],
      ["http://localhost:3000/api/auth/login", "https://evil.example"],
    ]) {
      const res = verifySameOriginRequest(
        new Request(reqUrl, { method: "POST", headers: { origin } }),
      );
      assert.ok(res);
      assert.equal(res.status, 403);
    }

    // Non-localhost production with missing APP_URL fails closed
    const missingCanonical = verifySameOriginRequest(
      new Request("https://academy.example.com/api/auth/login", {
        method: "POST",
        headers: { origin: "https://academy.example.com" },
      }),
    );
    assert.ok(missingCanonical);
    assert.equal(missingCanonical.status, 403);

    // Non-localhost production with invalid localhost APP_URL fails closed
    process.env.APP_URL = "http://localhost:3000";
    const invalidCanonical = verifySameOriginRequest(
      new Request("https://academy.example.com/api/auth/login", {
        method: "POST",
        headers: { origin: "https://academy.example.com" },
      }),
    );
    assert.ok(invalidCanonical);
    assert.equal(invalidCanonical.status, 403);
  } finally {
    process.env.NODE_ENV = prevNodeEnv;
    if (prevAppUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = prevAppUrl;
    if (prevPubUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = prevPubUrl;
  }
});
