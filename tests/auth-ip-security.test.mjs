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
  getClientIp,
  checkRateLimit,
  clearFailures,
  setRateLimitStore,
  inMemoryRateLimitStore,
} = jiti("@/shared/services/rateLimit");
const { GET: healthGet } = jiti("@/app/api/health/route");
const { POST: loginPost } = jiti("@/shared/api/auth/login/route");
const { POST: verifyPost } = jiti("@/shared/api/auth/activation/verify/route");

test("getClientIp ignores spoofed leftmost X-Forwarded-For and respects TRUSTED_PROXY_HOPS", () => {
  const prevHops = process.env.TRUSTED_PROXY_HOPS;
  const prevTrustReal = process.env.TRUST_X_REAL_IP;
  try {
    delete process.env.TRUST_X_REAL_IP;
    process.env.TRUSTED_PROXY_HOPS = "1";

    const spoofedReq = new Request("http://localhost:3000/api/auth/login", {
      headers: { "x-forwarded-for": "1.2.3.4, 203.0.113.55" },
    });
    assert.equal(getClientIp(spoofedReq), "203.0.113.55");

    process.env.TRUSTED_PROXY_HOPS = "2";
    const twoHopReq = new Request("http://localhost:3000/api/auth/login", {
      headers: { "x-forwarded-for": "9.9.9.9, 198.51.100.10, 10.0.0.2" },
    });
    assert.equal(getClientIp(twoHopReq), "198.51.100.10");

    const invalidReq = new Request("http://localhost:3000/api/auth/login", {
      headers: { "x-forwarded-for": "not-an-ip, also-bad" },
    });
    assert.equal(getClientIp(invalidReq), "unknown");

    process.env.TRUST_X_REAL_IP = "true";
    const realIpReq = new Request("http://localhost:3000/api/auth/login", {
      headers: {
        "x-real-ip": "192.0.2.44",
        "x-forwarded-for": "1.2.3.4, 203.0.113.55",
      },
    });
    assert.equal(getClientIp(realIpReq), "192.0.2.44");
  } finally {
    if (prevHops === undefined) delete process.env.TRUSTED_PROXY_HOPS;
    else process.env.TRUSTED_PROXY_HOPS = prevHops;
    if (prevTrustReal === undefined) delete process.env.TRUST_X_REAL_IP;
    else process.env.TRUST_X_REAL_IP = prevTrustReal;
  }
});

test("login returns generic 401 and triggers progressive 429 lockout with Retry-After after 5 failures", async () => {
  const email = `lockout-test-${Date.now()}@example.com`;
  const prevHops = process.env.TRUSTED_PROXY_HOPS;
  process.env.TRUSTED_PROXY_HOPS = "1";

  try {
    for (let i = 1; i <= 4; i++) {
      const res = await loginPost(
        new Request("http://localhost:3000/api/auth/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": `198.51.100.${i + 10}`,
          },
          body: JSON.stringify({
            identifier: email,
            password: "WrongPassword1",
            expectedRole: "student",
          }),
        }),
        {},
      );
      const body = await res.json();
      assert.equal(res.status, 401);
      assert.equal(body.error, "Invalid email/phone or password");
    }

    // 5th failure triggers temporary lockout (429 + Retry-After)
    const fifth = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "198.51.100.99",
        },
        body: JSON.stringify({
          identifier: email,
          password: "WrongPassword1",
          expectedRole: "student",
        }),
      }),
      {},
    );
    assert.equal(fifth.status, 429);
    assert.ok(Number(fifth.headers.get("Retry-After")) >= 200);
  } finally {
    clearFailures(`login:fail:email:${email}`);
    if (prevHops === undefined) delete process.env.TRUSTED_PROXY_HOPS;
    else process.env.TRUSTED_PROXY_HOPS = prevHops;
  }
});

test("login enforces per-IP rate limit with 429 and Retry-After even with spoofed leftmost XFF", async () => {
  const prevHops = process.env.TRUSTED_PROXY_HOPS;
  process.env.TRUSTED_PROXY_HOPS = "1";
  const realIp = "203.0.113.250";

  try {
    let hit429 = false;
    for (let i = 1; i <= 21; i++) {
      const res = await loginPost(
        new Request("http://localhost:3000/api/auth/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": `10.0.0.${i}, ${realIp}`,
          },
          body: JSON.stringify({
            identifier: `ip-test-${i}-${Date.now()}@example.com`,
            password: "WrongPassword1",
            expectedRole: "student",
          }),
        }),
        {},
      );
      if (res.status === 429) {
        hit429 = true;
        assert.ok(Number(res.headers.get("Retry-After")) > 0);
        break;
      }
    }
    assert.equal(hit429, true);
  } finally {
    if (prevHops === undefined) delete process.env.TRUSTED_PROXY_HOPS;
    else process.env.TRUSTED_PROXY_HOPS = prevHops;
  }
});

test("activation verify returns 429 with Retry-After when per-identifier limit exceeded", async () => {
  const email = `verify-rl-${Date.now()}@example.com`;
  let hit429 = false;

  for (let i = 1; i <= 11; i++) {
    const res = await verifyPost(
      new Request("http://localhost:3000/api/auth/activation/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": `198.51.100.${100 + i}`,
        },
        body: JSON.stringify({ identifier: email, code: "123456" }),
      }),
    );
    if (res.status === 429) {
      hit429 = true;
      assert.ok(Number(res.headers.get("Retry-After")) > 0);
      break;
    }
  }
  assert.equal(hit429, true);
  assert.equal(typeof checkRateLimit, "function");
});

const { GET: certVerifyGet } = jiti(
  "@/portals/visitor/api/certificates/verify/[token]/route",
);
const { GET: enrollCoursesGet } = jiti(
  "@/portals/visitor/api/enrollment-requests/courses/route",
);
const { POST: enrollRequestPost } = jiti(
  "@/portals/visitor/api/enrollment-requests/route",
);

test("certificate verify enforces 30/5m per-IP rate limit with Retry-After", async () => {
  const ip = "203.0.113.211";
  let hit429 = false;
  for (let i = 1; i <= 31; i++) {
    const res = await certVerifyGet(
      new Request("http://localhost:3000/api/certificates/verify/invalid", {
        headers: { "x-forwarded-for": ip },
      }),
      { params: { token: "short" } },
    );
    if (res.status === 429) {
      hit429 = true;
      assert.ok(Number(res.headers.get("Retry-After")) > 0);
      break;
    }
  }
  assert.equal(hit429, true);
});

test("getClientIp ignores x-real-ip unless TRUST_X_REAL_IP=true and supports TRUSTED_PROXY_HOPS=0", () => {
  const prevHops = process.env.TRUSTED_PROXY_HOPS;
  const prevTrustReal = process.env.TRUST_X_REAL_IP;
  try {
    delete process.env.TRUST_X_REAL_IP;
    process.env.TRUSTED_PROXY_HOPS = "1";

    const spoofedRealIpOnly = new Request("http://localhost:3000/api/auth/login", {
      headers: { "x-real-ip": "198.51.100.77" },
    });
    assert.equal(getClientIp(spoofedRealIpOnly), "unknown");

    process.env.TRUSTED_PROXY_HOPS = "0";
    const directExposed = new Request("http://localhost:3000/api/auth/login", {
      headers: { "x-forwarded-for": "203.0.113.55" },
    });
    assert.equal(getClientIp(directExposed), "unknown");
  } finally {
    if (prevHops === undefined) delete process.env.TRUSTED_PROXY_HOPS;
    else process.env.TRUSTED_PROXY_HOPS = prevHops;
    if (prevTrustReal === undefined) delete process.env.TRUST_X_REAL_IP;
    else process.env.TRUST_X_REAL_IP = prevTrustReal;
  }
});

test("setRateLimitStore supports custom shared store and restores in-memory store", () => {
  const seen = [];
  const customStore = {
    checkRateLimit(key, limit, windowMs) {
      seen.push({ key, limit, windowMs });
      return { allowed: true, retryAfterSeconds: 0 };
    },
    checkLockout() {
      return { locked: false, retryAfterSeconds: 0 };
    },
    recordFailure() {
      return { locked: false, retryAfterSeconds: 0 };
    },
    clearFailures() {},
  };

  try {
    setRateLimitStore(customStore);
    const res = checkRateLimit("custom:key", 5, 1000);
    assert.equal(res.allowed, true);
    assert.equal(seen.length, 1);
    assert.equal(seen[0].key, "custom:key");
  } finally {
    setRateLimitStore(inMemoryRateLimitStore);
  }
});

test("GET /api/health returns 200 healthy when database is reachable", async () => {
  const res = await healthGet();
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.status, "healthy");
});

test("enrollment-requests POST enforces 10/10m per-IP with Retry-After", async () => {
  const ip = "203.0.113.212";
  let hit429 = false;
  for (let i = 1; i <= 11; i++) {
    const res = await enrollRequestPost(
      new Request("http://localhost:3000/api/enrollment-requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": ip,
        },
        body: JSON.stringify({}),
      }),
      {},
    );
    if (res.status === 429) {
      hit429 = true;
      assert.ok(Number(res.headers.get("Retry-After")) > 0);
      break;
    }
  }
  assert.equal(hit429, true);
});

test("getClientIp ignores x-real-ip unless TRUST_X_REAL_IP=true and supports TRUSTED_PROXY_HOPS=0", () => {
  const prevHops = process.env.TRUSTED_PROXY_HOPS;
  const prevTrustReal = process.env.TRUST_X_REAL_IP;
  try {
    delete process.env.TRUST_X_REAL_IP;
    process.env.TRUSTED_PROXY_HOPS = "1";

    const spoofedRealIpOnly = new Request("http://localhost:3000/api/auth/login", {
      headers: { "x-real-ip": "198.51.100.77" },
    });
    assert.equal(getClientIp(spoofedRealIpOnly), "unknown");

    process.env.TRUSTED_PROXY_HOPS = "0";
    const directExposed = new Request("http://localhost:3000/api/auth/login", {
      headers: { "x-forwarded-for": "203.0.113.55" },
    });
    assert.equal(getClientIp(directExposed), "unknown");
  } finally {
    if (prevHops === undefined) delete process.env.TRUSTED_PROXY_HOPS;
    else process.env.TRUSTED_PROXY_HOPS = prevHops;
    if (prevTrustReal === undefined) delete process.env.TRUST_X_REAL_IP;
    else process.env.TRUST_X_REAL_IP = prevTrustReal;
  }
});

test("setRateLimitStore supports custom shared store and restores in-memory store", () => {
  const seen = [];
  const customStore = {
    checkRateLimit(key, limit, windowMs) {
      seen.push({ key, limit, windowMs });
      return { allowed: true, retryAfterSeconds: 0 };
    },
    checkLockout() {
      return { locked: false, retryAfterSeconds: 0 };
    },
    recordFailure() {
      return { locked: false, retryAfterSeconds: 0 };
    },
    clearFailures() {},
  };

  try {
    setRateLimitStore(customStore);
    const res = checkRateLimit("custom:key", 5, 1000);
    assert.equal(res.allowed, true);
    assert.equal(seen.length, 1);
    assert.equal(seen[0].key, "custom:key");
  } finally {
    setRateLimitStore(inMemoryRateLimitStore);
  }
});

test("GET /api/health returns 200 healthy when database is reachable", async () => {
  const res = await healthGet();
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.status, "healthy");
});

test("AdminSidebar and student Navbar logout buttons call /api/auth/logout and logout route clears session_id and cookie", async () => {
  const { readFile } = await import("node:fs/promises");
  const pathMod = await import("node:path");

  const adminSidebarSrc = await readFile(
    pathMod.default.resolve(
      process.cwd(),
      "src/portals/admin/components/layout/AdminSidebar.tsx",
    ),
    "utf8",
  );
  assert.match(adminSidebarSrc, /fetch\("\/api\/auth\/logout",\s*\{\s*method:\s*"POST"/);
  assert.match(adminSidebarSrc, /\/admin\/login/);

  const navbarSrc = await readFile(
    pathMod.default.resolve(
      process.cwd(),
      "src/portals/visitor/components/Navbar.tsx",
    ),
    "utf8",
  );
  assert.match(navbarSrc, /fetch\("\/api\/auth\/logout",\s*\{\s*method:\s*"POST"/);
  assert.match(navbarSrc, /handleStudentLogout/);
  assert.doesNotMatch(navbarSrc, /href="\/"[\s\S]{0,200}Log out/);

  const logoutRouteSrc = await readFile(
    pathMod.default.resolve(
      process.cwd(),
      "src/shared/api/auth/logout/route.ts",
    ),
    "utf8",
  );
  assert.match(logoutRouteSrc, /update users set session_id=null where id=\$1/);
  assert.match(logoutRouteSrc, /cookies\(\)\.set\("kbc",\s*""/);
  assert.match(logoutRouteSrc, /maxAge:\s*0/);
});

test("enrollment-requests/courses GET enforces 60/5m per-IP with Retry-After", async () => {
  const ip = "203.0.113.213";
  let hit429 = false;
  for (let i = 1; i <= 61; i++) {
    const res = await enrollCoursesGet(
      new Request("http://localhost:3000/api/enrollment-requests/courses", {
        headers: { "x-forwarded-for": ip },
      }),
      {},
    );
    if (res.status === 429) {
      hit429 = true;
      assert.ok(Number(res.headers.get("Retry-After")) > 0);
      break;
    }
  }
  assert.equal(hit429, true);
});

test("getClientIp ignores x-real-ip unless TRUST_X_REAL_IP=true and supports TRUSTED_PROXY_HOPS=0", () => {
  const prevHops = process.env.TRUSTED_PROXY_HOPS;
  const prevTrustReal = process.env.TRUST_X_REAL_IP;
  try {
    delete process.env.TRUST_X_REAL_IP;
    process.env.TRUSTED_PROXY_HOPS = "1";

    const spoofedRealIpOnly = new Request("http://localhost:3000/api/auth/login", {
      headers: { "x-real-ip": "198.51.100.77" },
    });
    assert.equal(getClientIp(spoofedRealIpOnly), "unknown");

    process.env.TRUSTED_PROXY_HOPS = "0";
    const directExposed = new Request("http://localhost:3000/api/auth/login", {
      headers: { "x-forwarded-for": "203.0.113.55" },
    });
    assert.equal(getClientIp(directExposed), "unknown");
  } finally {
    if (prevHops === undefined) delete process.env.TRUSTED_PROXY_HOPS;
    else process.env.TRUSTED_PROXY_HOPS = prevHops;
    if (prevTrustReal === undefined) delete process.env.TRUST_X_REAL_IP;
    else process.env.TRUST_X_REAL_IP = prevTrustReal;
  }
});

test("setRateLimitStore supports custom shared store and restores in-memory store", () => {
  const seen = [];
  const customStore = {
    checkRateLimit(key, limit, windowMs) {
      seen.push({ key, limit, windowMs });
      return { allowed: true, retryAfterSeconds: 0 };
    },
    checkLockout() {
      return { locked: false, retryAfterSeconds: 0 };
    },
    recordFailure() {
      return { locked: false, retryAfterSeconds: 0 };
    },
    clearFailures() {},
  };

  try {
    setRateLimitStore(customStore);
    const res = checkRateLimit("custom:key", 5, 1000);
    assert.equal(res.allowed, true);
    assert.equal(seen.length, 1);
    assert.equal(seen[0].key, "custom:key");
  } finally {
    setRateLimitStore(inMemoryRateLimitStore);
  }
});

test("GET /api/health returns 200 healthy when database is reachable", async () => {
  const res = await healthGet();
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.status, "healthy");
});

test("AdminSidebar and student Navbar logout buttons call /api/auth/logout and logout route clears session_id and cookie", async () => {
  const { readFile } = await import("node:fs/promises");
  const pathMod = await import("node:path");

  const adminSidebarSrc = await readFile(
    pathMod.default.resolve(
      process.cwd(),
      "src/portals/admin/components/layout/AdminSidebar.tsx",
    ),
    "utf8",
  );
  assert.match(adminSidebarSrc, /fetch\("\/api\/auth\/logout",\s*\{\s*method:\s*"POST"/);
  assert.match(adminSidebarSrc, /\/admin\/login/);

  const navbarSrc = await readFile(
    pathMod.default.resolve(
      process.cwd(),
      "src/portals/visitor/components/Navbar.tsx",
    ),
    "utf8",
  );
  assert.match(navbarSrc, /fetch\("\/api\/auth\/logout",\s*\{\s*method:\s*"POST"/);
  assert.match(navbarSrc, /handleStudentLogout/);
  assert.doesNotMatch(navbarSrc, /href="\/"[\s\S]{0,200}Log out/);

  const logoutRouteSrc = await readFile(
    pathMod.default.resolve(
      process.cwd(),
      "src/shared/api/auth/logout/route.ts",
    ),
    "utf8",
  );
  assert.match(logoutRouteSrc, /update users set session_id=null where id=\$1/);
  assert.match(logoutRouteSrc, /cookies\(\)\.set\("kbc",\s*""/);
  assert.match(logoutRouteSrc, /maxAge:\s*0/);
});
