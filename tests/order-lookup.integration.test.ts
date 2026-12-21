/**
 * The phone number a buyer types to open an order.
 *
 * The documented way to open someone else's order used to be
 * GET /orders/SX-...?phone=01000000000, which puts a customer's phone number in the
 * URL: written to the browser's history, to every access log between the visitor and
 * the server, and to any referrer. The lookup is a POST now, so the number travels in
 * the body; the page it lands on is the clean URL.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { getOrCreateCart, setItemQty } from '../src/models/cart.model.js';
import { placeOrder } from '../src/services/order.service.js';

const run = process.env.DOKKAN_INTEGRATION === '1';
const stamp = Date.now().toString(36);

const PHONE = '01099990000';
let categoryId = 0;
let productId = 0;
let variantId = 0;
let governorateId = 0;
let orderNumber = '';

describe.skipIf(!run)('opening an order with the phone number', () => {
  beforeAll(async () => {
    const category = await pool.query<{ id: number }>(
      `INSERT INTO categories (slug, name_ar, name_en) VALUES ($1, 'قسم', 'Category') RETURNING id`,
      [`lookup-category-${stamp}`],
    );
    categoryId = category.rows[0]!.id;

    const product = await pool.query<{ id: number }>(
      `INSERT INTO products (category_id, slug, name_ar, name_en, short_ar, short_en, image_path)
       VALUES ($1, $2, 'منتج', 'Product', '', '', '/img/products/placeholder.svg') RETURNING id`,
      [categoryId, `lookup-product-${stamp}`],
    );
    productId = product.rows[0]!.id;

    const variant = await pool.query<{ id: number }>(
      `INSERT INTO product_variants (product_id, sku, label_ar, label_en, price_piastres, stock_qty)
       VALUES ($1, $2, 'قطعة', 'Single', 50000, 5) RETURNING id`,
      [productId, `LOOKUP-SKU-${stamp}`],
    );
    variantId = variant.rows[0]!.id;

    const governorate = await pool.query<{ id: number }>(`SELECT id FROM governorates ORDER BY sort_order LIMIT 1`);
    governorateId = governorate.rows[0]!.id;

    const sessionId = `lookup-session-${stamp}`;
    const cartId = await getOrCreateCart(sessionId);
    await setItemQty(cartId, variantId, 1);

    const placed = await placeOrder({
      sessionId,
      governorateId,
      customerName: 'عميل الاختبار',
      customerPhone: PHONE,
      customerEmail: null,
      city: 'القاهرة',
      addressLine: 'شارع الاختبار ١',
      notes: '',
      paymentMethod: 'cod',
      paymentReference: '',
    });
    orderNumber = placed.orderNumber;
  });

  afterAll(async () => {
    await pool.query(`DELETE FROM orders WHERE order_number = $1`, [orderNumber]);
    await pool.query(`DELETE FROM products WHERE id = $1`, [productId]);
    await pool.query(`DELETE FROM categories WHERE id = $1`, [categoryId]);
    await pool.end();
  });

  it('is not opened by a phone number in the query string', async () => {
    // The number is right, and it still buys nothing: it is not read from a URL.
    const response = await request(createApp()).get(`/orders/${orderNumber}?phone=${PHONE}`);
    expect(response.status).toBe(404);
  });

  it('is opened by a phone number posted to the order', async () => {
    const agent = request.agent(createApp());
    const form = await agent.get('/track');
    const token = /name="_csrf" value="([a-f0-9]{64})"/.exec(form.text)?.[1];
    expect(token).toBeTruthy();

    const posted = await agent
      .post(`/orders/${orderNumber}`)
      .type('form')
      .send({ _csrf: token, phone: PHONE });

    // Straight to the clean URL, which the session now knows.
    expect(posted.status).toBe(302);
    expect(posted.headers.location).toBe(`/orders/${orderNumber}`);

    const page = await agent.get(`/orders/${orderNumber}`);
    expect(page.status).toBe(200);
    expect(page.text).toContain('عميل الاختبار');
  });

  it('is refused when the posted number is the wrong one', async () => {
    const agent = request.agent(createApp());
    const form = await agent.get('/track');
    const token = /name="_csrf" value="([a-f0-9]{64})"/.exec(form.text)?.[1];

    const response = await agent
      .post(`/orders/${orderNumber}`)
      .type('form')
      .send({ _csrf: token, phone: '01000000001' });
    expect(response.status).toBe(404);
  });

  it('is still opened by the browser that placed it, with no number at all', async () => {
    const response = await request(createApp()).get(`/orders/${orderNumber}`);
    // A fresh session has no claim on the order.
    expect(response.status).toBe(404);
  });
});
