import { Pool } from "pg";

const globalForPg = globalThis as typeof globalThis & { pgPool?: Pool };

const pool =
  globalForPg.pgPool ??
  new Pool({
    connectionString:
      process.env.DATABASE_URL ?? "postgresql://localhost:5433/fedwork",
    max: 20,
    idleTimeoutMillis: 30000,
    // Aggregates over 2M rows hold a client for seconds: under parallel load (a build's workers, a cold cache)
    // a 2 s wait for a free client failed pages and builds.
    connectionTimeoutMillis: 30000,
  });

globalForPg.pgPool = pool;

export async function query<T extends Record<string, unknown>>(
  text: string,
  params?: (string | number | null)[]
): Promise<T[]> {
  const result = await pool.query(text, params);
  return result.rows as T[];
}

export default pool;
