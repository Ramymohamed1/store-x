import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './pool.js';
import { seed } from './seed.js';
import { logger } from '../lib/logger.js';

const migrationsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../db/migrations');

async function migrate(): Promise<void> {
  await pool.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       id TEXT PRIMARY KEY,
       applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
     )`,
  );

  const files = (await readdir(migrationsDir)).filter((file) => file.endsWith('.sql')).sort();
  const { rows } = await pool.query<{ id: string }>(`SELECT id FROM schema_migrations`);
  const applied = new Set(rows.map((row) => row.id));

  for (const file of files) {
    if (applied.has(file)) {
      logger.info(`migration ${file} already applied`);
      continue;
    }
    const sql = await readFile(path.join(migrationsDir, file), 'utf8');
    const client = await pool.connect();
    try {
      // One transaction per migration: a half-applied schema is worse than none.
      await client.query('BEGIN');
      await client.query(sql);
      await client.query(`INSERT INTO schema_migrations (id) VALUES ($1)`, [file]);
      await client.query('COMMIT');
      logger.info(`migration ${file} applied`);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}

async function main(): Promise<void> {
  const reset = process.argv.includes('--reset');

  if (reset) {
    logger.warn('dropping the public schema (--reset)');
    await pool.query('DROP SCHEMA public CASCADE');
    await pool.query('CREATE SCHEMA public');
  }

  await migrate();

  const { rows } = await pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM products');
  const isEmpty = Number(rows[0]?.count ?? 0) === 0;

  if (isEmpty || reset) {
    await seed();
    logger.info('seed data written');
  } else {
    logger.info('products already exist, skipping seed (use npm run db:reset to start over)');
  }

  await pool.end();
}

main().catch(async (error) => {
  logger.error('database setup failed', error);
  await pool.end().catch(() => undefined);
  process.exit(1);
});
