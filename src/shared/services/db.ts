import { Pool, PoolClient, type PoolConfig } from "pg";

function parsePositiveIntEnv(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function createPoolConfig(connectionString?: string): PoolConfig {
  return {
    connectionString: connectionString ?? process.env.DATABASE_URL,
    max: parsePositiveIntEnv("PG_POOL_MAX", 15),
    idleTimeoutMillis: parsePositiveIntEnv("PG_IDLE_TIMEOUT_MS", 30_000),
    connectionTimeoutMillis: parsePositiveIntEnv("PG_CONNECTION_TIMEOUT_MS", 10_000),
    statement_timeout: parsePositiveIntEnv("PG_STATEMENT_TIMEOUT_MS", 30_000),
  };
}

const g = globalThis as unknown as { __pool?: Pool };
export const pool: Pool = g.__pool ?? (g.__pool = new Pool(createPoolConfig()));

export const q = async (text: string, params: unknown[] = []) =>
  (await pool.query(text, params)).rows as any[];

export async function tx<T>(fn: (c: PoolClient) => Promise<T>) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    const r = await fn(c);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}

// Anything with .query() — the shared pool or a transaction client.
export type Db = { query(text: string, params?: unknown[]): Promise<{ rows: any[] }> };
