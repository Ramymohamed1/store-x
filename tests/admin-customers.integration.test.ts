/**
 * The customer book in the back office: who signed up, what they spent, and a
 * search that finds a person whether the number is typed with the leading zero,
 * with the country code, or not at all.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';

const run = process.env.DOKKAN_INTEGRATION === '1';
const stamp = Date.now().toString(36);
const mobile = `011${String(Math.floor(Math.random() * 100_000_000)).padStart(8, '0')}`;
const e164 = `+20${mobile.slice(1)}`;
const customerName = `عميل الاختبار ${stamp}`;
let customerId = 0;

function csrfToken(html: string): string {
  const token = /name="_csrf" value="([a-f0-9]+)"/.exec(html)?.[1];
  if (!token) throw new Error('no CSRF token in that page');
  return token;
}

describe.skipIf(!run)('the customer list', () => {
  const app = createApp();
  let admin: ReturnType<typeof request.agent>;

  beforeAll(async () => {
    // A real account, made the way a shopper makes one.
    const shopper = request.agent(app);
    const form = await shopper.get('/account/signup');
    const created = await shopper.post('/account/signup').type('form').send({
      _csrf: csrfToken(form.text),
      name: customerName,
      phone: mobile,
      password: 'store-x-pass-1',
    });
    if (created.status !== 302) throw new Error(`signup failed: ${created.status}`);

    const row = await pool.query<{ id: number }>(`SELECT id FROM customers WHERE phone = $1`, [e164]);
    customerId = row.rows[0]!.id;

    // One order that was served, and one cancelled: only the first is money.
    await pool.query(
      `INSERT INTO orders (order_number, customer_id, customer_name, customer_phone, governorate_id,
                           city, address_line, payment_method, status, subtotal_piastres, shipping_piastres, total_piastres)
       VALUES ($1, $2, $3, $4, (SELECT id FROM governorates ORDER BY id LIMIT 1),
               'المنصورة', 'شارع الجمهورية', 'cod', 'delivered', 125000, 0, 125000),
              ($5, $2, $3, $4, (SELECT id FROM governorates ORDER BY id LIMIT 1),
               'المنصورة', 'شارع الجمهورية', 'cod', 'cancelled', 90000, 0, 90000)`,
      [`SXC-${stamp}-1`, customerId, customerName, mobile, `SXC-${stamp}-2`],
    );

    admin = request.agent(app);
    await admin.get('/lang/en');
    const loginPage = await admin.get('/admin/login');
    const login = await admin.post('/admin/login').type('form').send({
      _csrf: csrfToken(loginPage.text),
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    });
    if (login.status !== 302) throw new Error(`admin sign-in failed: ${login.status}`);
  });

  it('lists the account with its phone, its orders and what it actually spent', async () => {
    const page = await admin.get('/admin/customers');
    expect(page.status).toBe(200);
    expect(page.text).toContain(customerName);
    expect(page.text).toContain(e164);
    // 1,250.00 EGP served, and the cancelled 900 is not counted.
    expect(page.text).toContain('1,250.00');
    expect(page.text).not.toContain('2,150.00');
  });

  it('finds the account by name', async () => {
    const page = await admin.get('/admin/customers').query({ q: stamp });
    expect(page.status).toBe(200);
    expect(page.text).toContain(customerName);
  });

  it('finds the account by the number as it is typed locally', async () => {
    const page = await admin.get('/admin/customers').query({ q: mobile });
    expect(page.status).toBe(200);
    expect(page.text).toContain(customerName);
  });

  it('finds the account by the digits alone, without the country code', async () => {
    const page = await admin.get('/admin/customers').query({ q: mobile.slice(1) });
    expect(page.status).toBe(200);
    expect(page.text).toContain(customerName);
  });

  it('says so plainly when nothing matches', async () => {
    const page = await admin.get('/admin/customers').query({ q: 'no-such-customer-anywhere' });
    expect(page.status).toBe(200);
    expect(page.text).toContain('No customer matches that search');
  });
});

afterAll(async () => {
  if (run && customerId > 0) {
    await pool.query(`DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE customer_id = $1)`, [customerId]);
    await pool.query(`DELETE FROM orders WHERE customer_id = $1`, [customerId]);
    await pool.query(`DELETE FROM customers WHERE id = $1`, [customerId]);
  }
  await pool.end();
});
