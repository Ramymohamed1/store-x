import { pool, type Tx } from '../db/pool.js';

type Runner = Tx | typeof pool;

export type CouponKind = 'percent' | 'fixed';

export interface Coupon {
  id: number;
  code: string;
  kind: CouponKind;
  value: number;
  minOrderPiastres: number;
  maxUses: number | null;
  usedCount: number;
  startsAt: Date | null;
  endsAt: Date | null;
  isActive: boolean;
  createdAt: Date;
}

interface CouponRow {
  id: number;
  code: string;
  kind: CouponKind;
  value: number;
  min_order_piastres: number;
  max_uses: number | null;
  used_count: number;
  starts_at: Date | null;
  ends_at: Date | null;
  is_active: boolean;
  created_at: Date;
}

const map = (row: CouponRow): Coupon => ({
  id: row.id,
  code: row.code,
  kind: row.kind,
  value: row.value,
  minOrderPiastres: row.min_order_piastres,
  maxUses: row.max_uses,
  usedCount: row.used_count,
  startsAt: row.starts_at,
  endsAt: row.ends_at,
  isActive: row.is_active,
  createdAt: row.created_at,
});

const COLUMNS = `id, code, kind, value, min_order_piastres, max_uses, used_count,
                 starts_at, ends_at, is_active, created_at`;

/** A code is written down the way it is typed: upper case, no stray spaces. */
export function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export async function listCoupons(runner: Runner = pool): Promise<Coupon[]> {
  const { rows } = await runner.query<CouponRow>(
    `SELECT ${COLUMNS} FROM coupons ORDER BY is_active DESC, created_at DESC`,
  );
  return rows.map(map);
}

export async function findCouponById(id: number, runner: Runner = pool): Promise<Coupon | null> {
  const { rows } = await runner.query<CouponRow>(`SELECT ${COLUMNS} FROM coupons WHERE id = $1`, [id]);
  return rows[0] ? map(rows[0]) : null;
}

export async function findCouponByCode(code: string, runner: Runner = pool): Promise<Coupon | null> {
  const { rows } = await runner.query<CouponRow>(
    `SELECT ${COLUMNS} FROM coupons WHERE upper(code) = $1`,
    [normalizeCode(code)],
  );
  return rows[0] ? map(rows[0]) : null;
}

export interface CouponInput {
  code: string;
  kind: CouponKind;
  value: number;
  minOrderPiastres: number;
  maxUses: number | null;
  startsAt: Date | null;
  endsAt: Date | null;
  isActive: boolean;
}

export async function createCoupon(input: CouponInput, runner: Runner = pool): Promise<number> {
  const { rows } = await runner.query<{ id: number }>(
    `INSERT INTO coupons (code, kind, value, min_order_piastres, max_uses, starts_at, ends_at, is_active)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
    [
      normalizeCode(input.code), input.kind, input.value, input.minOrderPiastres,
      input.maxUses, input.startsAt, input.endsAt, input.isActive,
    ],
  );
  return rows[0]!.id;
}

export async function updateCoupon(id: number, input: CouponInput, runner: Runner = pool): Promise<void> {
  await runner.query(
    `UPDATE coupons
        SET code = $2, kind = $3, value = $4, min_order_piastres = $5, max_uses = $6,
            starts_at = $7, ends_at = $8, is_active = $9, updated_at = now()
      WHERE id = $1`,
    [
      id, normalizeCode(input.code), input.kind, input.value, input.minOrderPiastres,
      input.maxUses, input.startsAt, input.endsAt, input.isActive,
    ],
  );
}

export async function setCouponActive(id: number, active: boolean, runner: Runner = pool): Promise<void> {
  await runner.query(`UPDATE coupons SET is_active = $2, updated_at = now() WHERE id = $1`, [id, active]);
}

/**
 * Spends one use of a coupon inside the order's transaction. The condition is
 * the check and the increment in one statement, so two orders racing for the
 * last use cannot both get it: the second updates nothing and the caller rolls
 * the whole order back.
 */
export async function redeemCoupon(tx: Tx, code: string): Promise<boolean> {
  const { rowCount } = await tx.query(
    `UPDATE coupons
        SET used_count = used_count + 1, updated_at = now()
      WHERE upper(code) = $1
        AND is_active
        AND (max_uses IS NULL OR used_count < max_uses)
        AND (starts_at IS NULL OR starts_at <= now())
        AND (ends_at IS NULL OR ends_at >= now())`,
    [normalizeCode(code)],
  );
  return (rowCount ?? 0) > 0;
}

export async function codeExists(code: string, exceptId: number | null = null, runner: Runner = pool): Promise<boolean> {
  const { rows } = await runner.query(
    `SELECT 1 FROM coupons WHERE upper(code) = $1 AND ($2::int IS NULL OR id <> $2::int)`,
    [normalizeCode(code), exceptId],
  );
  return rows.length > 0;
}
