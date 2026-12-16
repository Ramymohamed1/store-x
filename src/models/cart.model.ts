import { pool, type Tx } from '../db/pool.js';

type Runner = Tx | typeof pool;

export interface CartItem {
  id: number;
  variantId: number;
  qty: number;
  unitPricePiastres: number;
  lineTotalPiastres: number;
  stockQty: number;
  productSlug: string;
  productNameAr: string;
  productNameEn: string;
  variantLabelAr: string;
  variantLabelEn: string;
  imagePath: string;
  isPurchasable: boolean;
}

interface CartItemRow {
  id: number;
  variant_id: number;
  qty: number;
  price_piastres: number;
  stock_qty: number;
  product_slug: string;
  product_name_ar: string;
  product_name_en: string;
  label_ar: string;
  label_en: string;
  image_path: string;
  is_active: boolean;
  product_active: boolean;
}

const mapItem = (row: CartItemRow): CartItem => ({
  id: row.id,
  variantId: row.variant_id,
  qty: row.qty,
  unitPricePiastres: row.price_piastres,
  lineTotalPiastres: row.price_piastres * row.qty,
  stockQty: row.stock_qty,
  productSlug: row.product_slug,
  productNameAr: row.product_name_ar,
  productNameEn: row.product_name_en,
  variantLabelAr: row.label_ar,
  variantLabelEn: row.label_en,
  imagePath: row.image_path,
  isPurchasable: row.is_active && row.product_active && row.stock_qty > 0,
});

/**
 * A cart belongs to a browser session, not to an account. Requiring registration
 * before checkout is a conversion killer here, so the session id is the owner and
 * the order keeps a copy of the customer details.
 */
export async function getOrCreateCart(sessionId: string, runner: Runner = pool): Promise<number> {
  const { rows } = await runner.query<{ id: number }>(
    `INSERT INTO carts (session_id) VALUES ($1)
     ON CONFLICT (session_id) DO UPDATE SET updated_at = now()
     RETURNING id`,
    [sessionId],
  );
  return rows[0]!.id;
}

export async function listCartItems(cartId: number, runner: Runner = pool): Promise<CartItem[]> {
  const { rows } = await runner.query<CartItemRow>(
    `SELECT ci.id, ci.variant_id, ci.qty, v.price_piastres, v.stock_qty,
            p.slug AS product_slug, p.name_ar AS product_name_ar, p.name_en AS product_name_en,
            v.label_ar, v.label_en, p.image_path, v.is_active, p.is_active AS product_active
       FROM cart_items ci
       JOIN product_variants v ON v.id = ci.variant_id
       JOIN products p ON p.id = v.product_id
      WHERE ci.cart_id = $1
      ORDER BY ci.created_at, ci.id`,
    [cartId],
  );
  return rows.map(mapItem);
}

/** Returns the resulting quantity in the cart for that variant. */
export async function setItemQty(
  cartId: number,
  variantId: number,
  qty: number,
  runner: Runner = pool,
): Promise<number> {
  const { rows } = await runner.query<{ qty: number }>(
    `INSERT INTO cart_items (cart_id, variant_id, qty) VALUES ($1, $2, $3)
     ON CONFLICT (cart_id, variant_id) DO UPDATE SET qty = EXCLUDED.qty
     RETURNING qty`,
    [cartId, variantId, qty],
  );
  return rows[0]!.qty;
}

export async function removeItem(cartId: number, itemId: number, runner: Runner = pool): Promise<boolean> {
  const result = await runner.query(`DELETE FROM cart_items WHERE cart_id = $1 AND id = $2`, [cartId, itemId]);
  return (result.rowCount ?? 0) > 0;
}

export async function clearCart(cartId: number, runner: Runner = pool): Promise<void> {
  await runner.query(`DELETE FROM cart_items WHERE cart_id = $1`, [cartId]);
}

export async function countItems(cartId: number, runner: Runner = pool): Promise<number> {
  const { rows } = await runner.query<{ count: string }>(
    `SELECT COALESCE(SUM(qty), 0)::text AS count FROM cart_items WHERE cart_id = $1`,
    [cartId],
  );
  return Number(rows[0]?.count ?? 0);
}

export async function findItem(cartId: number, itemId: number, runner: Runner = pool) {
  const { rows } = await runner.query<{ id: number; variant_id: number; qty: number }>(
    `SELECT id, variant_id, qty FROM cart_items WHERE cart_id = $1 AND id = $2`,
    [cartId, itemId],
  );
  return rows[0] ?? null;
}

/** Cart badge for the header: read-only, and never creates a cart row for a visitor. */
/**
 * Sign-in regenerates the session id, and the cart is keyed on it. Without this the
 * shopper would watch their cart empty the moment they signed in, so the rows are
 * moved to the new id. The NOT EXISTS keeps the unique constraint on carts
 * satisfied if the new session somehow already owns a cart.
 */
export async function moveCartToSession(fromSessionId: string, toSessionId: string): Promise<void> {
  if (fromSessionId === toSessionId) return;
  await pool.query(
    `UPDATE carts SET session_id = $2, updated_at = now()
      WHERE session_id = $1
        AND NOT EXISTS (SELECT 1 FROM carts WHERE session_id = $2)`,
    [fromSessionId, toSessionId],
  );
}

export async function countItemsForSession(sessionId: string, runner: Runner = pool): Promise<number> {
  const { rows } = await runner.query<{ count: string }>(
    `SELECT COALESCE(SUM(ci.qty), 0)::text AS count
       FROM cart_items ci
       JOIN carts c ON c.id = ci.cart_id
      WHERE c.session_id = $1`,
    [sessionId],
  );
  return Number(rows[0]?.count ?? 0);
}
