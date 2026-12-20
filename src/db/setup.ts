import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './pool.js';
import { ensureAdmin, seed } from './seed.js';
import { seedClothing } from './seed-clothing.js';
import { logger } from '../lib/logger.js';
import { env } from '../config/env.js';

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

  // Before anything else: the admin login must match ADMIN_EMAIL / ADMIN_PASSWORD
  // in the environment on every boot. It used to be written only by the seed, so
  // rotating the password in the dashboard changed nothing on a live database.
  await ensureAdmin();
  logger.info(`admin account synced for ${env.ADMIN_EMAIL}`);

  const { rows } = await pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM products');
  const isEmpty = Number(rows[0]?.count ?? 0) === 0;

  if (isEmpty || reset) {
    // Two catalogues ship with this app: the general shop it started as, and the
    // clothing shop a garment retailer demos. STORE_PROFILE picks one for an empty
    // database; an existing database is never re-seeded, so switching the variable
    // cannot overwrite a live catalogue.
    if (env.STORE_PROFILE === 'clothing') {
      await seedClothing();
      logger.info('clothing catalogue written');
    } else {
      await seed();
      logger.info('seed data written');
    }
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
