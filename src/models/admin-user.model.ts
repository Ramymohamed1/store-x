import { pool, type Tx } from '../db/pool.js';

type Runner = Tx | typeof pool;

export interface AdminUser {
  id: number;
  email: string;
  name: string;
  passwordHash: string;
  role: 'admin' | 'staff';
}

export async function findAdminByEmail(email: string, runner: Runner = pool): Promise<AdminUser | null> {
  const { rows } = await runner.query<{
    id: number; email: string; name: string; password_hash: string; role: 'admin' | 'staff';
  }>(
    `SELECT id, email, name, password_hash, role FROM admin_users WHERE lower(email) = lower($1) LIMIT 1`,
    [email],
  );
  const row = rows[0];
  if (!row) return null;
  return { id: row.id, email: row.email, name: row.name, passwordHash: row.password_hash, role: row.role };
}

export async function upsertAdmin(
  input: { email: string; name: string; passwordHash: string },
  runner: Runner = pool,
): Promise<void> {
  await runner.query(
    `INSERT INTO admin_users (email, name, password_hash)
     VALUES ($1, $2, $3)
     ON CONFLICT (email) DO NOTHING`,
    [input.email, input.name, input.passwordHash],
  );
}

/** Replace a stored hash after a successful sign-in with a newer scheme. */
export async function rehashAdminPassword(id: number, passwordHash: string): Promise<void> {
  await pool.query(`UPDATE admin_users SET password_hash = $2 WHERE id = $1`, [id, passwordHash]);
}
