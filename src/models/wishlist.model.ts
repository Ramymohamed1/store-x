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
   WHERE w.session_id = $1
   GROUP BY w.id, p.id, c.id
   ORDER BY w.created_at DESC`;

/** The saved list for one browser session, newest first. */
export async function listWishlist(sessionId: string): Promise<WishlistEntry[]> {
  const { rows } = await pool.query<EntryRow>(SELECT_ENTRIES, [sessionId]);
  return rows.map(mapEntry);
}

/** Just the product ids, for the pressed state on the catalogue cards. */
export async function wishlistProductIds(sessionId: string): Promise<number[]> {
  const { rows } = await pool.query<{ product_id: number }>(
    `SELECT product_id FROM wishlist_items WHERE session_id = $1`,
    [sessionId],
  );
  return rows.map((row) => row.product_id);
}

export async function countWishlist(sessionId: string): Promise<number> {
  const { rows } = await pool.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM wishlist_items WHERE session_id = $1`,
    [sessionId],
  );
  return Number(rows[0]?.count ?? 0);
}

/**
 * Saving is a toggle: the same button that adds removes. Returns the state it
 * ended in, so the page can say what happened rather than guessing.
 */
export async function toggleWishlist(sessionId: string, productId: number): Promise<'added' | 'removed' | 'unknown-product'> {
  const product = await pool.query(`SELECT 1 FROM products WHERE id = $1 AND is_active`, [productId]);
  if (product.rowCount === 0) return 'unknown-product';

  const removed = await pool.query(
    `DELETE FROM wishlist_items WHERE session_id = $1 AND product_id = $2`,
    [sessionId, productId],
  );
  if (removed.rowCount && removed.rowCount > 0) return 'removed';

  await pool.query(
    `INSERT INTO wishlist_items (session_id, product_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [sessionId, productId],
  );
  return 'added';
}

export async function removeFromWishlist(sessionId: string, productId: number): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM wishlist_items WHERE session_id = $1 AND product_id = $2`,
    [sessionId, productId],
  );
  return (result.rowCount ?? 0) > 0;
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
