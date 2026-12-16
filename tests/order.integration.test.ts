/**
 * Integration tests: real Postgres, real transactions, real row locks.
 * Run with `npm run test:db` against a database you are happy to write to.
 * Skipped otherwise, so `npm test` stays green on a machine with no database.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { getOrCreateCart, setItemQty } from '../src/models/cart.model.js';
import { CheckoutError, changeOrderStatus, placeOrder } from '../src/services/order.service.js';
import { HttpError } from '../src/lib/http-error.js';

const run = process.env.DOKKAN_INTEGRATION === '1';
const stamp = Date.now().toString(36);

let categoryId = 0;
let productId = 0;
let variantId = 0;
let governorateId = 0;
const sessionA = `test-session-a-${stamp}`;
const sessionB = `test-session-b-${stamp}`;

async function makeCart(sessionId: string, qty: number): Promise<void> {
  const cartId = await getOrCreateCart(sessionId);
  await setItemQty(cartId, variantId, qty);
}

const customer = {
  customerName: 'اختبار التزامن',
  customerPhone: '01011112222',
  customerEmail: null,
  city: 'القاهرة',
  addressLine: 'شارع الاختبار ١، الدور الأول',
  notes: '',
  paymentMethod: 'cod' as const,
  paymentReference: '',
};

describe.skipIf(!run)('placing an order', () => {
  beforeAll(async () => {
    const category = await pool.query<{ id: number }>(
      `INSERT INTO categories (slug, name_ar, name_en) VALUES ($1, 'قسم اختبار', 'Test category') RETURNING id`,
      [`test-category-${stamp}`],
    );
    categoryId = category.rows[0]!.id;

    const product = await pool.query<{ id: number }>(
      `INSERT INTO products (category_id, slug, name_ar, name_en, short_ar, short_en, image_path)
       VALUES ($1, $2, 'منتج اختبار', 'Test product', '', '', '/img/products/placeholder.svg') RETURNING id`,
      [categoryId, `test-product-${stamp}`],
    );
    productId = product.rows[0]!.id;

    // One unit on the shelf: the whole point of the test.
    const variant = await pool.query<{ id: number }>(
      `INSERT INTO product_variants (product_id, sku, label_ar, label_en, price_piastres, stock_qty)
       VALUES ($1, $2, 'قطعة', 'Single', 129900, 1) RETURNING id`,
      [productId, `TEST-SKU-${stamp}`],
    );
    variantId = variant.rows[0]!.id;

    const governorate = await pool.query<{ id: number }>(`SELECT id FROM governorates ORDER BY sort_order LIMIT 1`);
    governorateId = governorate.rows[0]!.id;

    await makeCart(sessionA, 1);
    await makeCart(sessionB, 1);
  });

  afterAll(async () => {
    await pool.query(`DELETE FROM orders WHERE customer_name = $1`, [customer.customerName]);
    await pool.query(`DELETE FROM carts WHERE session_id = ANY($1::text[])`, [[sessionA, sessionB]]);
    await pool.query(`DELETE FROM products WHERE id = $1`, [productId]);
    await pool.query(`DELETE FROM categories WHERE id = $1`, [categoryId]);
    await pool.end();
  });

  it('sells the last unit exactly once when two checkouts race', async () => {
    const results = await Promise.allSettled([
      placeOrder({ ...customer, sessionId: sessionA, governorateId }),
      placeOrder({ ...customer, sessionId: sessionB, governorateId }),
    ]);

    const fulfilled = results.filter((result) => result.status === 'fulfilled');
    const rejected = results.filter((result) => result.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const failure = (rejected[0] as PromiseRejectedResult).reason;
    expect(failure).toBeInstanceOf(CheckoutError);
    expect((failure as CheckoutError).code).toBe('STOCK');
    expect((failure as CheckoutError).problems[0]?.available).toBe(0);

    const stock = await pool.query<{ stock_qty: number }>(`SELECT stock_qty FROM product_variants WHERE id = $1`, [variantId]);
    expect(stock.rows[0]!.stock_qty).toBe(0);

    const orders = await pool.query(`SELECT id FROM orders WHERE customer_name = $1`, [customer.customerName]);
    expect(orders.rowCount).toBe(1);
  });

  it('snapshots the price and the names onto the order line', async () => {
    const { rows } = await pool.query<{
      product_name_ar: string; unit_price_piastres: number; qty: number; line_total_piastres: number;
    }>(
      `SELECT product_name_ar, unit_price_piastres, qty, line_total_piastres
         FROM order_items
        WHERE order_id = (SELECT id FROM orders WHERE customer_name = $1 LIMIT 1)`,
      [customer.customerName],
    );
    expect(rows[0]).toMatchObject({
      product_name_ar: 'منتج اختبار',
      unit_price_piastres: 129900,
      qty: 1,
      line_total_piastres: 129900,
    });
  });

  it('refuses an illegal status jump and restocks on cancellation', async () => {
    const { rows } = await pool.query<{ id: number }>(
      `SELECT id FROM orders WHERE customer_name = $1 LIMIT 1`,
      [customer.customerName],
    );
    const order = rows[0]!;

    await expect(changeOrderStatus(order.id, { status: 'delivered', actor: 'test' })).rejects.toBeInstanceOf(HttpError);

    await changeOrderStatus(order.id, { status: 'cancelled', actor: 'test', note: 'customer changed their mind' });

    const stock = await pool.query<{ stock_qty: number }>(`SELECT stock_qty FROM product_variants WHERE id = $1`, [variantId]);
    expect(stock.rows[0]!.stock_qty).toBe(1);

    const events = await pool.query<{ to_status: string }>(
      `SELECT to_status FROM order_events WHERE order_id = $1 ORDER BY id`,
      [order.id],
    );
    expect(events.rows.map((row) => row.to_status)).toEqual(['pending', 'cancelled']);
  });
});
