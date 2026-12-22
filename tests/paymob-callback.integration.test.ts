/**
 * The gateway's callback, delivered twice.
 *
 * Paymob retries a callback it did not get a clean answer for, and two deliveries
 * can arrive at the same moment. The order must end up paid once, with one line in
 * its history, whatever the two copies do to each other.
 *
 * The second describe is the other half of the same guard: with no HMAC secret
 * configured the route must refuse, not believe. That refusal is one `if` away from
 * becoming "no secret, no check", so it is pinned here before anyone edits the path.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createHmac } from 'node:crypto';
import { pool } from '../src/db/pool.js';
import { getOrCreateCart, setItemQty } from '../src/models/cart.model.js';
import { placeOrder } from '../src/services/order.service.js';
import { setPaymobOrderId } from '../src/models/order.model.js';

const run = process.env.DOKKAN_INTEGRATION === '1';
const stamp = Date.now().toString(36);
const SECRET = 'test-hmac-secret-for-the-callback';
const PAYMOB_ORDER_ID = `9${stamp.replace(/\D/g, '').padEnd(7, '0').slice(0, 7)}`;
const TRANSACTION_ID = `5${stamp.replace(/\D/g, '').padEnd(7, '0').slice(0, 7)}`;

const SIGNED_FIELDS = [
  'amount_cents',
  'created_at',
  'currency',
  'error_occured',
  'has_parent_transaction',
  'id',
  'integration_id',
  'is_3d_secure',
  'is_auth',
  'is_capture',
  'is_refunded',
  'is_standalone_payment',
  'is_voided',
  'order',
  'owner',
  'pending',
  'source_data.pan',
  'source_data.sub_type',
  'source_data.type',
  'success',
];

function signedCallback(amountPiastres: number, overrides: Record<string, string> = {}): Record<string, string> {
  const query: Record<string, string> = {
    amount_cents: String(amountPiastres),
    created_at: '2026-12-21T18:00:00.000000',
    currency: 'EGP',
    error_occured: 'false',
    has_parent_transaction: 'false',
    id: TRANSACTION_ID,
    integration_id: '12345',
    is_3d_secure: 'true',
    is_auth: 'false',
    is_capture: 'false',
    is_refunded: 'false',
    is_standalone_payment: 'true',
    is_voided: 'false',
    order: PAYMOB_ORDER_ID,
    owner: '77',
    pending: 'false',
    'source_data.pan': '2346',
    'source_data.sub_type': 'MasterCard',
    'source_data.type': 'card',
    success: 'true',
    ...overrides,
  };
  const concatenated = SIGNED_FIELDS.map((name) => query[name] ?? '').join('');
  query.hmac = createHmac('sha512', SECRET).update(concatenated).digest('hex');
  return query;
}

let categoryId = 0;
let productId = 0;
let variantId = 0;
let orderNumber = '';
let orderId = 0;
let totalPiastres = 0;

describe.skipIf(!run)('a callback delivered twice at once', () => {
  let app: Express;

  beforeAll(async () => {
    const category = await pool.query<{ id: number }>(
      `INSERT INTO categories (slug, name_ar, name_en) VALUES ($1, 'قسم', 'Category') RETURNING id`,
      [`paymob-category-${stamp}`],
    );
    categoryId = category.rows[0]!.id;

    const product = await pool.query<{ id: number }>(
      `INSERT INTO products (category_id, slug, name_ar, name_en, short_ar, short_en, image_path)
       VALUES ($1, $2, 'منتج', 'Product', '', '', '/img/products/placeholder.svg') RETURNING id`,
      [categoryId, `paymob-product-${stamp}`],
    );
    productId = product.rows[0]!.id;

    const variant = await pool.query<{ id: number }>(
      `INSERT INTO product_variants (product_id, sku, label_ar, label_en, price_piastres, stock_qty)
       VALUES ($1, $2, 'قطعة', 'Single', 75000, 5) RETURNING id`,
      [productId, `PAYMOB-SKU-${stamp}`],
    );
    variantId = variant.rows[0]!.id;

    const governorate = await pool.query<{ id: number }>(`SELECT id FROM governorates ORDER BY sort_order LIMIT 1`);

    const sessionId = `paymob-session-${stamp}`;
    const cartId = await getOrCreateCart(sessionId);
    await setItemQty(cartId, variantId, 1);

    const placed = await placeOrder({
      sessionId,
      governorateId: governorate.rows[0]!.id,
      customerName: 'عميل الاختبار',
      customerPhone: '01099990001',
      customerEmail: null,
      city: 'القاهرة',
      addressLine: 'شارع الاختبار ١',
      notes: '',
      paymentMethod: 'cod',
      paymentReference: '',
    });
    orderNumber = placed.orderNumber;
    await setPaymobOrderId(orderNumber, PAYMOB_ORDER_ID);
    const row = await pool.query<{ id: number; total_piastres: string }>(
      `SELECT id, total_piastres FROM orders WHERE order_number = $1`,
      [orderNumber],
    );
    orderId = row.rows[0]!.id;
    totalPiastres = Number(row.rows[0]!.total_piastres);

    // The route reads the secret from the environment the app was built with, so the
    // app for this file is built after the secret is set.
    process.env.PAYMOB_HMAC_SECRET = SECRET;
    vi.resetModules();
    const { createApp } = await import('../src/app.js');
    app = createApp();
  });

  afterAll(async () => {
    await pool.query(`DELETE FROM orders WHERE order_number = $1`, [orderNumber]);
    await pool.query(`DELETE FROM products WHERE id = $1`, [productId]);
    await pool.query(`DELETE FROM categories WHERE id = $1`, [categoryId]);
  });

  it('pays the order once and writes one line of history', async () => {
    const query = signedCallback(totalPiastres);

    const [first, second] = await Promise.all([
      request(app).post('/payments/paymob/callback').query(query),
      request(app).post('/payments/paymob/callback').query(query),
    ]);

    expect([first.status, second.status]).toEqual([200, 200]);

    const order = await pool.query<{ payment_status: string; paymob_transaction_id: string }>(
      `SELECT payment_status, paymob_transaction_id FROM orders WHERE id = $1`,
      [orderId],
    );
    expect(order.rows[0]!.payment_status).toBe('paid');
    expect(order.rows[0]!.paymob_transaction_id).toBe(TRANSACTION_ID);

    const events = await pool.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM order_events WHERE order_id = $1 AND actor = 'paymob'`,
      [orderId],
    );
    expect(events.rows[0]!.count).toBe(1);
  });

  it('refuses the callback when no secret is configured', async () => {
    const saved = process.env.PAYMOB_HMAC_SECRET;
    process.env.PAYMOB_HMAC_SECRET = '';
    vi.resetModules();
    const { createApp } = await import('../src/app.js');
    const bare = createApp();

    const response = await request(bare).post('/payments/paymob/callback').query(signedCallback(totalPiastres));

    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({ ok: false, reason: 'not configured' });
    process.env.PAYMOB_HMAC_SECRET = saved;
  });
});

describe.skipIf(!run)('a callback that is not a payment', () => {
  let app: Express;
  let secondOrderNumber = '';
  let secondOrderId = 0;
  let secondPaymobOrderId = '';
  let amount = 0;
  // Kept so the fixture rows go when the file does: a product left in the catalogue
  // changes what every later listing test sees, which is how a price-window test
  // started failing for a reason that had nothing to do with prices.
  let secondCategoryId = 0;
  let secondProductId = 0;

  beforeAll(async () => {
    const category = await pool.query<{ id: number }>(
      `INSERT INTO categories (slug, name_ar, name_en) VALUES ($1, 'قسم', 'Category') RETURNING id`,
      [`paymob-state-category-${stamp}`],
    );
    secondCategoryId = category.rows[0]!.id;
    const product = await pool.query<{ id: number }>(
      `INSERT INTO products (category_id, slug, name_ar, name_en, short_ar, short_en, image_path)
       VALUES ($1, $2, 'منتج', 'Product', '', '', '/img/products/placeholder.svg') RETURNING id`,
      [category.rows[0]!.id, `paymob-state-product-${stamp}`],
    );
    secondProductId = product.rows[0]!.id;
    const variant = await pool.query<{ id: number }>(
      `INSERT INTO product_variants (product_id, sku, label_ar, label_en, price_piastres, stock_qty)
       VALUES ($1, $2, 'قطعة', 'Single', 64000, 5) RETURNING id`,
      [product.rows[0]!.id, `PAYMOB-STATE-SKU-${stamp}`],
    );
    const governorate = await pool.query<{ id: number }>(`SELECT id FROM governorates ORDER BY sort_order LIMIT 1`);

    const sessionId = `paymob-state-session-${stamp}`;
    const cartId = await getOrCreateCart(sessionId);
    await setItemQty(cartId, variant.rows[0]!.id, 1);

    const placed = await placeOrder({
      sessionId,
      governorateId: governorate.rows[0]!.id,
      customerName: 'عميل الاختبار',
      customerPhone: '01099990002',
      customerEmail: null,
      city: 'القاهرة',
      addressLine: 'شارع الاختبار ١',
      notes: '',
      paymentMethod: 'cod',
      paymentReference: '',
    });
    secondOrderNumber = placed.orderNumber;
    secondPaymobOrderId = `8${stamp.replace(/\D/g, '').padEnd(7, '0').slice(0, 7)}`;
    await setPaymobOrderId(secondOrderNumber, secondPaymobOrderId);
    const row = await pool.query<{ id: number; total_piastres: string }>(
      `SELECT id, total_piastres FROM orders WHERE order_number = $1`,
      [secondOrderNumber],
    );
    secondOrderId = row.rows[0]!.id;
    amount = Number(row.rows[0]!.total_piastres);

    process.env.PAYMOB_HMAC_SECRET = SECRET;
    vi.resetModules();
    const { createApp } = await import('../src/app.js');
    app = createApp();
  });

  afterAll(async () => {
    await pool.query(`DELETE FROM orders WHERE order_number = $1`, [secondOrderNumber]);
    await pool.query(`DELETE FROM products WHERE id = $1`, [secondProductId]);
    await pool.query(`DELETE FROM categories WHERE id = $1`, [secondCategoryId]);
  });

  const state = async () => {
    const row = await pool.query<{ payment_status: string }>(
      `SELECT payment_status FROM orders WHERE id = $1`,
      [secondOrderId],
    );
    return row.rows[0]!.payment_status;
  };

  it('does not pay an order for a transaction that has not settled', async () => {
    const response = await request(app)
      .post('/payments/paymob/callback')
      .query(signedCallback(amount, { order: secondPaymobOrderId, pending: 'true' }));

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ state: 'pending' });
    expect(await state()).toBe('unpaid');
  });

  it('refuses a transaction in another currency', async () => {
    const response = await request(app)
      .post('/payments/paymob/callback')
      .query(signedCallback(amount, { order: secondPaymobOrderId, currency: 'USD' }));

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ reason: 'currency mismatch' });
    expect(await state()).toBe('unpaid');
  });

  it('pays, then records the money being given back', async () => {
    const paid = await request(app)
      .post('/payments/paymob/callback')
      .query(signedCallback(amount, { order: secondPaymobOrderId }));
    expect(paid.status).toBe(200);
    expect(await state()).toBe('paid');

    const refunded = await request(app)
      .post('/payments/paymob/callback')
      .query(signedCallback(amount, { order: secondPaymobOrderId, is_refunded: 'true' }));
    expect(refunded.status).toBe(200);
    expect(refunded.body).toMatchObject({ state: 'refunded' });
    expect(await state()).toBe('refunded');

    const events = await pool.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM order_events WHERE order_id = $1 AND actor = 'paymob' AND to_status = 'refunded'`,
      [secondOrderId],
    );
    expect(events.rows[0]!.count).toBe(1);
  });
});

// One pool for the file: the second block's setup needs it after the first has torn
// its own rows down.
afterAll(async () => {
  await pool.end();
});
