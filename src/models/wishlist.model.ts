import { pool } from '../db/pool.js';

export interface WishlistEntry {
  id: number;
  productId: number;
  slug: string;
  nameAr: string;
  nameEn: string;
  shortAr: string;
  shortEn: string;
  imagePath: string;
  categoryNameAr: string;
  categoryNameEn: string;
  minPrice: number;
  maxPrice: number;
  totalStock: number;
  addedAt: Date;
}

/**
 * Who the list belongs to.
 *
 * A signed-in shopper's list is the account's, so it follows them to another
 * device. A visitor without an account still gets a list on their session, the
 * same owner as the cart, and it is merged into the account the first time they
 * sign in (mergeGuestWishlist). Requiring an account to save anything would mean a
 * first-time visitor cannot use the star at all, which is worse than the merge.
 */
export interface WishlistOwner {
  sessionId: string;
  customerId: number | null;
}

export function wishlistOwner(sessionId: string, customerId: number | null): WishlistOwner {
  return { sessionId, customerId };
}

/**
 * The account wins when there is one; otherwise the session. $1 is null for a
 * visitor, and `customer_id = NULL` matches nothing, so the same fragment serves
 * both cases without a second query shape.
 */
const OWNER_CLAUSE = `(w.customer_id = $1 OR (w.customer_id IS NULL AND w.session_id = $2))`;

interface EntryRow {
  id: number;
  product_id: number;
  slug: string;
  name_ar: string;
  name_en: string;
  short_ar: string;
  short_en: string;
  image_path: string;
  category_name_ar: string;
  category_name_en: string;
  min_price: number;
  max_price: number;
  total_stock: number;
  created_at: Date;
}

const mapEntry = (row: EntryRow): WishlistEntry => ({
  id: row.id,
  productId: row.product_id,
  slug: row.slug,
  nameAr: row.name_ar,
  nameEn: row.name_en,
  shortAr: row.short_ar,
  shortEn: row.short_en,
  imagePath: row.image_path,
  categoryNameAr: row.category_name_ar,
  categoryNameEn: row.category_name_en,
  minPrice: row.min_price,
  maxPrice: row.max_price,
  totalStock: row.total_stock,
  addedAt: row.created_at,
});

const SELECT_ENTRIES = `
  SELECT w.id,
         p.id AS product_id,
         p.slug,
         p.name_ar,
         p.name_en,
         p.short_ar,
         p.short_en,
         p.image_path,
         c.name_ar AS category_name_ar,
         c.name_en AS category_name_en,
         MIN(v.price_piastres)::int AS min_price,
         MAX(v.price_piastres)::int AS max_price,
         COALESCE(SUM(v.stock_qty), 0)::int AS total_stock,
         w.created_at
    FROM wishlist_items w
    JOIN products p ON p.id = w.product_id
    JOIN categories c ON c.id = p.category_id
    LEFT JOIN product_variants v ON v.product_id = p.id AND v.is_active
   WHERE ${OWNER_CLAUSE}
   GROUP BY w.id, p.id, c.id
   ORDER BY w.created_at DESC`;

/** The saved list for one owner, newest first. */
export async function listWishlist(owner: WishlistOwner): Promise<WishlistEntry[]> {
  const { rows } = await pool.query<EntryRow>(SELECT_ENTRIES, [owner.customerId, owner.sessionId]);
  return rows.map(mapEntry);
}

/** Just the product ids, for the pressed state on the catalogue cards. */
export async function wishlistProductIds(owner: WishlistOwner): Promise<number[]> {
  const { rows } = await pool.query<{ product_id: number }>(
    `SELECT w.product_id FROM wishlist_items w WHERE ${OWNER_CLAUSE}`,
    [owner.customerId, owner.sessionId],
  );
  return rows.map((row) => row.product_id);
}

export async function countWishlist(owner: WishlistOwner): Promise<number> {
  const { rows } = await pool.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM wishlist_items w WHERE ${OWNER_CLAUSE}`,
    [owner.customerId, owner.sessionId],
  );
  return Number(rows[0]?.count ?? 0);
}

/**
 * Saving is a toggle: the same button that adds removes. Returns the state it
 * ended in, so the page can say what happened rather than guessing.
 */
export async function toggleWishlist(owner: WishlistOwner, productId: number): Promise<'added' | 'removed' | 'unknown-product'> {
  const product = await pool.query(`SELECT 1 FROM products WHERE id = $1 AND is_active`, [productId]);
  if (product.rowCount === 0) return 'unknown-product';

  const removed = await pool.query(
    `DELETE FROM wishlist_items w WHERE ${OWNER_CLAUSE} AND w.product_id = $3`,
    [owner.customerId, owner.sessionId, productId],
  );
  if (removed.rowCount && removed.rowCount > 0) return 'removed';

  await pool.query(
    `INSERT INTO wishlist_items (session_id, customer_id, product_id) VALUES ($1, $2, $3)
     ON CONFLICT DO NOTHING`,
    [owner.sessionId, owner.customerId, productId],
  );
  return 'added';
}

export async function removeFromWishlist(owner: WishlistOwner, productId: number): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM wishlist_items w WHERE ${OWNER_CLAUSE} AND w.product_id = $3`,
    [owner.customerId, owner.sessionId, productId],
  );
  return (result.rowCount ?? 0) > 0;
}

/**
 * Hands everything a visitor saved before signing in to their account.
 *
 * The rows are re-owned rather than copied: a copy would collide with the
 * UNIQUE (session_id, product_id) the guest row already holds, and re-owning keeps
 * the date it was saved on. A product the account already has from another device
 * is dropped from the guest copy first, so the merge cannot leave two rows for one
 * product on one account.
 */
export async function mergeGuestWishlist(sessionId: string, customerId: number): Promise<number> {
  await pool.query(
    `DELETE FROM wishlist_items guest
      USING wishlist_items mine
      WHERE guest.session_id = $1 AND guest.customer_id IS NULL
        AND mine.customer_id = $2 AND mine.product_id = guest.product_id`,
    [sessionId, customerId],
  );

  const moved = await pool.query(
    `UPDATE wishlist_items SET customer_id = $2 WHERE session_id = $1 AND customer_id IS NULL`,
    [sessionId, customerId],
  );
  return moved.rowCount ?? 0;
}

/**
 * Moving a saved item into the cart needs a concrete variant, and the wish list
 * stores products rather than variants. The first variant with stock is the one
 * a customer would have picked; when nothing has stock the caller says so.
 */
export async function firstAvailableVariantId(productId: number): Promise<number | null> {
  const { rows } = await pool.query<{ id: number }>(
    `SELECT id FROM product_variants
      WHERE product_id = $1 AND is_active AND stock_qty > 0
      ORDER BY price_piastres ASC
      LIMIT 1`,
    [productId],
  );
  return rows[0]?.id ?? null;
}
