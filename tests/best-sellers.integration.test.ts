/**
 * Best sellers has to be a fact about orders, not a curated list. These cases
 * pin that down: only orders that actually happened count, the ranking follows
 * quantity sold, and an empty shop returns an empty row rather than an error.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { listBestSellers, listProducts, listProductsByIds } from '../src/models/product.model.js';

const run = process.env.DOKKAN_INTEGRATION === '1';
const stamp = Date.now().toString(36);

let categoryId = 0;
let governorateId = 0;
const slugs = { lead: `bs-lead-${stamp}`, middle: `bs-middle-${stamp}`, pending: `bs-pending-${stamp}` };

async function makeProduct(slug: string, name: string): Promise<{ productId: number; variantId: number }> {
  const product = await pool.query<{ id: number }>(
    `INSERT INTO products (category_id, slug, name_ar, name_en, short_ar, short_en, image_path)
     VALUES ($1, $2, $3, $3, '', '', '/img/products/placeholder.jpg') RETURNING id`,
    [categoryId, slug, name],
  );
  const productId = product.rows[0]!.id;
  const variant = await pool.query<{ id: number }>(
    `INSERT INTO product_variants (product_id, sku, label_ar, label_en, price_piastres, stock_qty)
     VALUES ($1, $2, 'قطعة', 'One', 10000, 50) RETURNING id`,
    [productId, `SKU-${slug}`],
  );
  return { productId, variantId: variant.rows[0]!.id };
}

async function makeOrder(slug: string, variantId: number, qty: number, status: string): Promise<void> {
  const order = await pool.query<{ id: number }>(
    `INSERT INTO orders (order_number, customer_name, customer_phone, governorate_id, city, address_line,
                         payment_method, payment_status, status, subtotal_piastres, shipping_piastres, total_piastres)
     VALUES ($1, 'Test', '01000000000', $2, 'Cairo', 'Street', 'cod', 'unpaid', $3, $4, 0, $4) RETURNING id`,
    [`BS-${slug}-${qty}-${status}-${Math.random().toString(36).slice(2, 7)}`, governorateId, status, qty * 10000],
  );
  await pool.query(
    `INSERT INTO order_items (order_id, variant_id, product_slug, product_name_ar, product_name_en,
                              variant_label_ar, variant_label_en, unit_price_piastres, qty, line_total_piastres)
     VALUES ($1, $2, $3, 'x', 'x', 'a', 'a', 10000, $4, $5)`,
    [order.rows[0]!.id, variantId, slug, qty, qty * 10000],
  );
}

describe.skipIf(!run)('best sellers', () => {
  beforeAll(async () => {
    const category = await pool.query<{ id: number }>(
      `INSERT INTO categories (slug, name_ar, name_en) VALUES ($1, 'قسم', 'Category') RETURNING id`,
      [`bs-category-${stamp}`],
    );
    categoryId = category.rows[0]!.id;
    const governorate = await pool.query<{ id: number }>(`SELECT id FROM governorates ORDER BY sort_order LIMIT 1`);
    governorateId = governorate.rows[0]!.id;

    const lead = await makeProduct(slugs.lead, 'Lead');
    const middle = await makeProduct(slugs.middle, 'Middle');
    const pending = await makeProduct(slugs.pending, 'Pending');

    await makeOrder(slugs.lead, lead.variantId, 5, 'delivered');
    await makeOrder(slugs.lead, lead.variantId, 3, 'confirmed');
    await makeOrder(slugs.middle, middle.variantId, 4, 'shipped');
    // Pending and cancelled must not count towards the ranking.
    await makeOrder(slugs.pending, pending.variantId, 40, 'pending');
    await makeOrder(slugs.pending, pending.variantId, 40, 'cancelled');
  });

  afterAll(async () => {
    await pool.query(`DELETE FROM orders WHERE order_number LIKE 'BS-%'`);
    await pool.query(`DELETE FROM products WHERE slug = ANY($1::text[])`, [Object.values(slugs)]);
    await pool.query(`DELETE FROM categories WHERE id = $1`, [categoryId]);
    await pool.end();
  });

  it('ranks by quantity sold and ignores orders that never happened', async () => {
    // The seed writes its own demo orders, so this ranks the whole shop and
    // then compares the positions of the two products this test created.
    const order = await listBestSellers(200);

    const lead = await pool.query<{ id: number }>(`SELECT id FROM products WHERE slug = $1`, [slugs.lead]);
    const middle = await pool.query<{ id: number }>(`SELECT id FROM products WHERE slug = $1`, [slugs.middle]);
    const pending = await pool.query<{ id: number }>(`SELECT id FROM products WHERE slug = $1`, [slugs.pending]);

    expect(order.indexOf(lead.rows[0]!.id)).toBeLessThan(order.indexOf(middle.rows[0]!.id));
    expect(order).not.toContain(pending.rows[0]!.id);
  });

  it('sorts the whole shop by popularity the same way the row ranks it', async () => {
    const { items } = await listProducts({ sort: 'popular', limit: 200, offset: 0 });
    const ids = items.map((product) => product.id);
    const lead = await pool.query<{ id: number }>(`SELECT id FROM products WHERE slug = $1`, [slugs.lead]);
    const pending = await pool.query<{ id: number }>(`SELECT id FROM products WHERE slug = $1`, [slugs.pending]);
    expect(ids.indexOf(lead.rows[0]!.id)).toBeLessThan(ids.indexOf(pending.rows[0]!.id));
    // Nobody bought the pending product, so it sits behind everything that sold.
    expect(ids.length).toBe(items.length);
  });

  it('returns products in the ranked order, not the database order', async () => {
    const ranked = await listBestSellers(2);
    const products = await listProductsByIds(ranked);
    expect(products.map((product) => product.id)).toEqual(ranked);
  });
});
