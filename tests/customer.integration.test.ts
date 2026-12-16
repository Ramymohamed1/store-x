/**
 * Customer accounts, end to end through the app: signup, sign-in, the wish list
 * following the account instead of the browser, and the buyer-only rating rule.
 * Needs a database with seed data, like the other integration suites.
 */
import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';

const run = process.env.DOKKAN_INTEGRATION === '1';
const stamp = Date.now().toString(36);

const customerIds: number[] = [];
const orderIds: number[] = [];

function nextMobile(): string {
  return `010${String(Math.floor(Math.random() * 100_000_000)).padStart(8, '0')}`;
}

function csrfToken(html: string): string {
  const token = /name="_csrf" value="([a-f0-9]+)"/.exec(html)?.[1];
  if (!token) throw new Error('no CSRF token in that page');
  return token;
}

async function signUp(agent: ReturnType<typeof request.agent>, name = 'سامي عبد الله') {
  const phone = nextMobile();
  const form = await agent.get('/account/signup');
  const created = await agent.post('/account/signup').type('form').send({
    _csrf: csrfToken(form.text),
    name,
    phone,
    password: 'store-x-pass-1',
  });
  const row = await pool.query<{ id: number }>(`SELECT id FROM customers WHERE phone = $1`, [
    `+20${phone.slice(1)}`,
  ]);
  if (row.rows[0]) customerIds.push(row.rows[0].id);
  return { phone, status: created.status, location: created.headers.location, id: row.rows[0]?.id ?? 0 };
}

/** An order that contains the given product, for the buyer-only rule. */
async function placeOrderFor(customerId: number, phoneLocal: string, name: string): Promise<void> {
  const product = await pool.query<{
    id: number; slug: string; name_ar: string; name_en: string;
    variant_id: number; label_ar: string; label_en: string; price: number;
  }>(
    `SELECT p.id, p.slug, p.name_ar, p.name_en, v.id AS variant_id,
            v.label_ar, v.label_en, v.price_piastres AS price
       FROM products p JOIN product_variants v ON v.product_id = p.id
      WHERE p.slug = 'leather-loafers' ORDER BY v.id LIMIT 1`,
  );
  const p = product.rows[0]!;

  const order = await pool.query<{ id: number }>(
    `INSERT INTO orders (order_number, customer_id, customer_name, customer_phone, governorate_id,
                         city, address_line, payment_method, subtotal_piastres, shipping_piastres, total_piastres)
     VALUES ($1, $2, $3, $4, (SELECT id FROM governorates ORDER BY id LIMIT 1),
             'المنصورة', 'شارع الجمهورية', 'cod', $5, 0, $5)
     RETURNING id`,
    [`SXT-${stamp}-${orderIds.length + 1}`, customerId, name, phoneLocal, p.price],
  );
  const orderId = order.rows[0]!.id;
  orderIds.push(orderId);

  await pool.query(
    `INSERT INTO order_items (order_id, variant_id, product_slug, product_name_ar, product_name_en,
                              variant_label_ar, variant_label_en, unit_price_piastres, qty, line_total_piastres)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 1, $8)`,
    [orderId, p.variant_id, p.slug, p.name_ar, p.name_en, p.label_ar, p.label_en, p.price],
  );
}

describe.skipIf(!run)('customer accounts over HTTP', () => {
  const app = createApp();

  it('creates an account, signs the visitor in, and stores an E.164 number and a bcrypt hash', async () => {
    const agent = request.agent(app);
    const account = await signUp(agent);

    expect(account.status).toBe(302);
    expect(account.location).toBe('/account');

    const page = await agent.get('/account');
    expect(page.status).toBe(200);
    expect(page.text).toContain('سامي عبد الله');

    const row = await pool.query<{ phone: string; password_hash: string }>(
      `SELECT phone, password_hash FROM customers WHERE id = $1`,
      [account.id],
    );
    expect(row.rows[0]!.phone).toBe(`+20${account.phone.slice(1)}`);
    // Twelve rounds of bcrypt, and never the password itself.
    expect(row.rows[0]!.password_hash).toMatch(/^\$2[aby]\$12\$/);
    expect(row.rows[0]!.password_hash).not.toContain('store-x-pass-1');
  });

  it('refuses a number that already has an account, and says so', async () => {
    const agent = request.agent(app);
    const account = await signUp(agent);

    const other = request.agent(app);
    const form = await other.get('/account/signup');
    const again = await other.post('/account/signup').type('form').send({
      _csrf: csrfToken(form.text),
      name: 'اسم آخر',
      phone: account.phone,
      password: 'another-pass-1',
    });

    expect(again.status).toBe(422);
    expect(again.text).toContain('هذا الرقم مسجل بالفعل');
  });

  it('refuses a wrong password without revealing whether the number exists', async () => {
    const agent = request.agent(app);
    const account = await signUp(agent);

    const stranger = request.agent(app);
    const form = await stranger.get('/account/login');
    const token = csrfToken(form.text);

    const wrong = await stranger.post('/account/login').type('form').send({
      _csrf: token, phone: account.phone, password: 'not-the-password',
    });
    expect(wrong.status).toBe(401);
    expect(wrong.text).toContain('الرقم أو كلمة المرور غير صحيحة');

    // An unknown number gets the same message.
    const unknown = await stranger.post('/account/login').type('form').send({
      _csrf: token, phone: nextMobile(), password: 'not-the-password',
    });
    expect(unknown.status).toBe(401);
    expect(unknown.text).toContain('الرقم أو كلمة المرور غير صحيحة');
  });

  it('signs in with the right password and keeps the guest wish list', async () => {
    const agent = request.agent(app);
    const product = await pool.query<{ id: number; name_ar: string }>(
      `SELECT id, name_ar FROM products WHERE slug = 'leather-loafers'`,
    );
    const productId = product.rows[0]!.id;

    // Saved before there was an account: owned by the browser session. The token
    // comes from the product page, which is where the star lives.
    const page = await agent.get('/p/leather-loafers');
    const saved = await agent.post('/wishlist/items').type('form').send({
      _csrf: csrfToken(page.text), productId: String(productId), redirect: '/wishlist',
    });
    expect(saved.status).toBe(302);

    const account = await signUp(agent);
    expect(account.status).toBe(302);

    const list = await agent.get('/wishlist');
    expect(list.status).toBe(200);
    expect(list.text).toContain(product.rows[0]!.name_ar);

    // It now belongs to the account, so another device sees it too.
    const owned = await pool.query(
      `SELECT 1 FROM wishlist_items WHERE customer_id = $1 AND product_id = $2`,
      [account.id, productId],
    );
    expect(owned.rowCount).toBe(1);
  });

  it('confirms a saved item with a toast at the top, once', async () => {
    const agent = request.agent(app);
    const product = await pool.query<{ id: number }>(
      `SELECT id FROM products WHERE slug = 'leather-loafers'`,
    );
    const productId = product.rows[0]!.id;

    const page = await agent.get('/p/leather-loafers');
    const saved = await agent.post('/wishlist/items').type('form').send({
      _csrf: csrfToken(page.text), productId: String(productId), redirect: '/wishlist',
    });
    expect(saved.status).toBe(302);

    const list = await agent.get('/wishlist');
    expect(list.text).toContain('data-toasts');
    expect(list.text).toContain('toast__text');
    expect(list.text).toContain('تم الحفظ في المفضلة');
    expect(list.text).toContain('data-toast-close');

    // Said once: the next page has nothing left to announce.
    const again = await agent.get('/wishlist');
    expect(again.text).not.toContain('data-toasts');
  });

  it('gives the star control to a buyer of that product only', async () => {
    const buyer = request.agent(app);
    const buyerAccount = await signUp(buyer, 'مشتري');
    await placeOrderFor(buyerAccount.id, buyerAccount.phone, 'مشتري');

    const buyerPage = await buyer.get('/p/leather-loafers');
    expect(buyerPage.status).toBe(200);
    expect(buyerPage.text).toContain('review-star-5');
    expect(buyerPage.text).toContain('يمكنك تقييم هذا المنتج لأنك اشتريته');

    const nonBuyer = request.agent(app);
    await signUp(nonBuyer, 'زائر');
    const nonBuyerPage = await nonBuyer.get('/p/leather-loafers');
    expect(nonBuyerPage.status).toBe(200);
    expect(nonBuyerPage.text).not.toContain('review-star-5');
    expect(nonBuyerPage.text).toContain('التقييم متاح لمن اشترى هذا المنتج فقط');

    const signedOut = await request(app).get('/p/leather-loafers');
    expect(signedOut.text).not.toContain('review-star-5');
    expect(signedOut.text).toContain('لتكتب تقييمًا');
  });

  it('accepts one review from a buyer, holds it for moderation, and refuses a second', async () => {
    const buyer = request.agent(app);
    const account = await signUp(buyer, 'مشتري ثانٍ');
    await placeOrderFor(account.id, account.phone, 'مشتري ثانٍ');

    const product = await pool.query<{ id: number }>(`SELECT id FROM products WHERE slug = 'leather-loafers'`);
    const productId = product.rows[0]!.id;

    const page = await buyer.get('/p/leather-loafers');
    const submitted = await buyer.post('/reviews').type('form').send({
      _csrf: csrfToken(page.text),
      productId: String(productId),
      rating: '5',
      body: 'الجلد ممتاز والمقاس مضبوط، ووصل في يومين.',
      redirect: '/p/leather-loafers#reviews',
    });
    expect(submitted.status).toBe(302);

    const stored = await pool.query<{ status: string; verified_purchase: boolean; author_name: string }>(
      `SELECT status, verified_purchase, author_name FROM product_reviews WHERE customer_id = $1 AND product_id = $2`,
      [account.id, productId],
    );
    expect(stored.rowCount).toBe(1);
    expect(stored.rows[0]!.status).toBe('pending');
    expect(stored.rows[0]!.verified_purchase).toBe(true);
    // The name on the review is the account's, not something the form supplied.
    expect(stored.rows[0]!.author_name).toBe('مشتري ثانٍ');

    const second = await buyer.post('/reviews').type('form').send({
      _csrf: csrfToken(page.text),
      productId: String(productId),
      rating: '4',
      body: 'تقييم آخر لنفس المنتج من نفس الحساب.',
      redirect: '/p/leather-loafers#reviews',
    });
    expect(second.status).toBe(302);

    const after = await pool.query(`SELECT 1 FROM product_reviews WHERE customer_id = $1 AND product_id = $2`, [
      account.id,
      productId,
    ]);
    expect(after.rowCount).toBe(1);
  });

  it('refuses a review posted by someone who has not bought the product, and by a visitor', async () => {
    const nonBuyer = request.agent(app);
    await signUp(nonBuyer, 'غير مشترٍ');
    const product = await pool.query<{ id: number }>(`SELECT id FROM products WHERE slug = 'leather-loafers'`);
    const productId = product.rows[0]!.id;

    const page = await nonBuyer.get('/p/leather-loafers');
    const attempt = await nonBuyer.post('/reviews').type('form').send({
      _csrf: csrfToken(page.text),
      productId: String(productId),
      rating: '1',
      body: 'لم أشتر هذا المنتج ولكني أكتب عنه على أي حال.',
      redirect: '/p/leather-loafers#reviews',
    });
    expect(attempt.status).toBe(302);

    const rows = await pool.query(
      `SELECT 1 FROM product_reviews WHERE product_id = $1 AND body LIKE 'لم أشتر%'`,
      [productId],
    );
    expect(rows.rowCount).toBe(0);

    // A visitor with no session at all is sent to sign in, not told to buy.
    const visitor = request.agent(app);
    const visitorPage = await visitor.get('/p/leather-loafers');
    const visitorAttempt = await visitor.post('/reviews').type('form').send({
      _csrf: csrfToken(visitorPage.text),
      productId: String(productId),
      rating: '3',
      body: 'زائر بدون حساب يحاول كتابة تقييم على المنتج.',
      redirect: '/p/leather-loafers#reviews',
    });
    expect(visitorAttempt.status).toBe(302);
    expect(visitorAttempt.headers.location).toContain('/account/login');
  });

  it('shows the account its own orders and opens them without a phone in the URL', async () => {
    const agent = request.agent(app);
    const account = await signUp(agent, 'صاحب الطلب');
    await placeOrderFor(account.id, account.phone, 'صاحب الطلب');

    const page = await agent.get('/account');
    expect(page.status).toBe(200);
    const orderNumber = /href="\/orders\/(SXT-[^"]+)"/.exec(page.text)?.[1];
    expect(orderNumber).toBeTruthy();

    const order = await agent.get(`/orders/${orderNumber}`);
    expect(order.status).toBe(200);
    expect(order.text).toContain(orderNumber!);
  });

  it('sends a visitor to sign in before the account page, and keeps the destination', async () => {
    const visitor = request.agent(app);
    const response = await visitor.get('/account');
    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('/account/login?redirect=%2Faccount');
  });
});

afterAll(async () => {
  for (const id of orderIds) {
    await pool.query(`DELETE FROM order_items WHERE order_id = $1`, [id]);
    await pool.query(`DELETE FROM order_events WHERE order_id = $1`, [id]);
    await pool.query(`DELETE FROM orders WHERE id = $1`, [id]);
  }
  for (const id of customerIds) {
    await pool.query(`DELETE FROM product_reviews WHERE customer_id = $1`, [id]);
    await pool.query(`DELETE FROM wishlist_items WHERE customer_id = $1`, [id]);
    await pool.query(`DELETE FROM customers WHERE id = $1`, [id]);
  }
  await pool.end();
});
