import { pool } from '../db/pool.js';

/**
 * A reset token, stored as a hash. The value in the link is the only copy of the
 * secret, so this table is useless to anyone who reads it.
 */
export interface PasswordReset {
  id: number;
  customerId: number;
  expiresAt: Date;
  usedAt: Date | null;
}

interface Row {
  id: number;
  customer_id: number;
  expires_at: Date;
  used_at: Date | null;
}

const map = (row: Row): PasswordReset => ({
  id: row.id,
  customerId: row.customer_id,
  expiresAt: row.expires_at,
  usedAt: row.used_at,
});

export async function createPasswordReset(input: {
  customerId: number;
  tokenHash: string;
  expiresAt: Date;
}): Promise<void> {
  // One live token per account: asking again replaces the last link, so an old
  // message cannot be used after the shopper asks for a new one.
  await pool.query(
    `UPDATE customer_password_resets SET used_at = now()
      WHERE customer_id = $1 AND used_at IS NULL`,
    [input.customerId],
  );
  await pool.query(
    `INSERT INTO customer_password_resets (customer_id, token_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [input.customerId, input.tokenHash, input.expiresAt],
  );
}

export async function findUsableReset(tokenHash: string): Promise<PasswordReset | null> {
  const { rows } = await pool.query<Row>(
    `SELECT id, customer_id, expires_at, used_at
       FROM customer_password_resets
      WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
      LIMIT 1`,
    [tokenHash],
  );
  return rows[0] ? map(rows[0]) : null;
}

/** Marks the token spent. Returns false when it was already used, so two
 *  submissions of the same link cannot both change the password. */
export async function consumePasswordReset(id: number): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE customer_password_resets SET used_at = now() WHERE id = $1 AND used_at IS NULL`,
    [id],
  );
  return (rowCount ?? 0) > 0;
}
