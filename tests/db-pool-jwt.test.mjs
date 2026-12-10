import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { SignJWT, jwtVerify } from "jose";

const require = createRequire(import.meta.url);
const jiti = require("jiti")(import.meta.url, {
  alias: { "@": path.resolve(process.cwd(), "src") },
});

const { createPoolConfig, pool, q } = jiti("@/shared/services/db");
const { prisma } = jiti("@/shared/services/prisma");
const { getJwtSecretBytes } = jiti("@/shared/services/auth");

test("createPoolConfig applies safe defaults and respects positive env overrides", () => {
  const envKeys = [
    "PG_POOL_MAX",
    "PG_IDLE_TIMEOUT_MS",
    "PG_CONNECTION_TIMEOUT_MS",
    "PG_STATEMENT_TIMEOUT_MS",
  ];
  const prev = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]));

  try {
    for (const k of envKeys) delete process.env[k];
    const defaults = createPoolConfig("postgres://user:pass@localhost:5432/db");
    assert.equal(defaults.max, 15);
    assert.equal(defaults.idleTimeoutMillis, 30_000);
    assert.equal(defaults.connectionTimeoutMillis, 10_000);
    assert.equal(defaults.statement_timeout, 30_000);

    process.env.PG_POOL_MAX = "25";
    process.env.PG_IDLE_TIMEOUT_MS = "15000";
    process.env.PG_CONNECTION_TIMEOUT_MS = "5000";
    process.env.PG_STATEMENT_TIMEOUT_MS = "20000";
    const custom = createPoolConfig();
    assert.equal(custom.max, 25);
    assert.equal(custom.idleTimeoutMillis, 15_000);
    assert.equal(custom.connectionTimeoutMillis, 5_000);
    assert.equal(custom.statement_timeout, 20_000);

    process.env.PG_POOL_MAX = "-5";
    assert.equal(createPoolConfig().max, 15);
  } finally {
    for (const k of envKeys) {
      if (prev[k] === undefined) delete process.env[k];
      else process.env[k] = prev[k];
    }
  }
});

test("shared pg.Pool is cached on globalThis and works with both q() and Prisma", async () => {
  assert.equal((globalThis).__pool, pool);

  const pgRows = await q("SELECT 1 AS ok");
  assert.equal(pgRows[0]?.ok, 1);

  const prismaRows = await prisma.$queryRaw`SELECT 1 AS ok`;
  assert.equal(Array.isArray(prismaRows), true);
  assert.equal(Number(prismaRows[0]?.ok), 1);
});

test("getJwtSecretBytes rejects missing or weak JWT_SECRET in production without exposing secret", async () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevSecret = process.env.JWT_SECRET;

  try {
    process.env.NODE_ENV = "production";

    delete process.env.JWT_SECRET;
    assert.throws(() => getJwtSecretBytes(), /JWT_SECRET is required in production/);

    const weakSecret = "too-short-secret-123";
    process.env.JWT_SECRET = weakSecret;
    let capturedErr = null;
    try {
      getJwtSecretBytes();
    } catch (e) {
      capturedErr = e;
    }
    assert.ok(capturedErr instanceof Error);
    assert.match(capturedErr.message, /at least 32 bytes/);
    assert.equal(capturedErr.message.includes(weakSecret), false);

    process.env.JWT_SECRET = "a".repeat(32);
    const keyBytes = getJwtSecretBytes();
    assert.ok(keyBytes instanceof Uint8Array);
    assert.equal(keyBytes.byteLength, 32);

    const token = await new SignJWT({ role: "student", sid: "test-sid" })
      .setSubject("1")
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("1h")
      .sign(keyBytes);
    const verified = await jwtVerify(token, keyBytes);
    assert.equal(verified.payload.sub, "1");
    assert.equal(verified.payload.sid, "test-sid");
  } finally {
    process.env.NODE_ENV = prevNodeEnv;
    if (prevSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevSecret;
  }
});
