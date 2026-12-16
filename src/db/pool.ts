import pg from 'pg';
import { env, isProduction } from '../config/env.js';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: isProduction ? 10 : 4,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  // Managed Postgres (Neon, Supabase, Render) terminates TLS with a certificate
  // that is not in the container trust store, so verification is relaxed there.
  // Locally (docker compose) there is no TLS at all.
  ssl: isProduction ? { rejectUnauthorized: false } : undefined,
});

pool.on('error', (error) => {
  console.error('[db] idle client error', error);
});

export type Tx = pg.PoolClient;

/**
 * Runs `fn` inside a transaction and guarantees a rollback if it throws.
 * Everything that writes more than one row goes through here.
 */
export async function withTransaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.error('[db] rollback failed', rollbackError);
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function closePool(): Promise<void> {
  await pool.end();
}
