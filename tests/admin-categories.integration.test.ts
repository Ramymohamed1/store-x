/**
 * The categories screen, end to end: a shelf can be written down, renamed and
 * removed, a shelf that still holds products is refused, and a new shelf shows
 * up in the shop's own navigation without a deploy.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';

const run = process.env.DOKKAN_INTEGRATION === '1';
const stamp = Date.now().toString(36);

function csrfToken(html: string): string {
  const token = /name="_csrf" value="([a-f0-9]+)"/.exec(html)?.[1];
  if (!token) throw new Error('no CSRF token in that page');
  return token;
}

describe.skipIf(!run)('the categories screen', () => {
  const app = createApp();
  let admin: ReturnType<typeof request.agent>;
  let categoryId = 0;
  const slug = `test-shelf-${stamp}`;
  const renamed = `${slug}-renamed`;

  beforeAll(async () => {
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

  it('lists the categories the shop already has', async () => {
    const page = await admin.get('/admin/categories');
    expect(page.status).toBe(200);
    expect(page.text).toContain('Clothing');
    expect(page.text).toContain('/c/clothing');
  });

  it('writes a new category down and shows it in the shop', async () => {
    const form = await admin.get('/admin/categories/new');
    const created = await admin
      .post('/admin/categories')
      .type('form')
      .send({ _csrf: csrfToken(form.text), slug, nameAr: 'رف تجريبي', nameEn: 'Test shelf', sortOrder: '9' });

    expect(created.status).toBe(302);
    expect(created.headers.location).toBe('/admin/categories');

    const row = await pool.query<{ id: number }>(`SELECT id FROM categories WHERE slug = $1`, [slug]);
    categoryId = row.rows[0]!.id;
    expect(categoryId).toBeGreaterThan(0);

    const list = await admin.get('/admin/categories');
    expect(list.text).toContain('رف تجريبي');

    // The shelf is reachable, and the shop's navigation carries it: the nav is
    // the database, not three links written into the template.
    const shop = await request(app).get('/');
    expect(shop.status).toBe(200);
    expect(shop.text).toContain(`/c/${slug}`);

    const shelf = await request(app).get(`/c/${slug}`);
    expect(shelf.status).toBe(200);
    expect(shelf.text).toContain('رف تجريبي');
  });

  it('refuses a slug another shelf already owns', async () => {
    const form = await admin.get('/admin/categories/new');
    const refused = await admin
      .post('/admin/categories')
      .type('form')
      .send({ _csrf: csrfToken(form.text), slug: 'clothing', nameAr: 'مكرر', nameEn: 'Duplicate', sortOrder: '1' });

    expect(refused.status).toBe(422);
    expect(refused.text).toContain('already in use');
  });

  it('renames a shelf, and the shop follows', async () => {
    const form = await admin.get(`/admin/categories/${categoryId}/edit`);
    expect(form.status).toBe(200);

    const saved = await admin
      .post(`/admin/categories/${categoryId}`)
      .type('form')
      .send({ _csrf: csrfToken(form.text), slug: renamed, nameAr: 'رف تجريبي', nameEn: 'Test shelf renamed', sortOrder: '9' });

    expect(saved.status).toBe(302);
    expect((await request(app).get(`/c/${renamed}`)).status).toBe(200);
    expect((await request(app).get(`/c/${slug}`)).status).toBe(404);
  });

  it('will not delete a shelf that still holds products', async () => {
    const busy = await pool.query<{ id: number }>(
      `SELECT c.id FROM categories c JOIN products p ON p.category_id = c.id GROUP BY c.id LIMIT 1`,
    );
    const id = busy.rows[0]!.id;
    const form = await admin.get(`/admin/categories/${id}/edit`);
    const refused = await admin
      .post(`/admin/categories/${id}/delete`)
      .type('form')
      .send({ _csrf: csrfToken(form.text) });

    expect(refused.status).toBe(302);
    expect(refused.headers.location).toBe(`/admin/categories/${id}/edit`);
    const still = await pool.query(`SELECT id FROM categories WHERE id = $1`, [id]);
    expect(still.rowCount).toBe(1);
  });

  it('deletes an empty shelf', async () => {
    const form = await admin.get(`/admin/categories/${categoryId}/edit`);
    const deleted = await admin
      .post(`/admin/categories/${categoryId}/delete`)
      .type('form')
      .send({ _csrf: csrfToken(form.text) });

    expect(deleted.status).toBe(302);
    expect(deleted.headers.location).toBe('/admin/categories');
    const gone = await pool.query(`SELECT id FROM categories WHERE id = $1`, [categoryId]);
    expect(gone.rowCount).toBe(0);
    expect((await request(app).get(`/c/${renamed}`)).status).toBe(404);
  });
});

afterAll(async () => {
  if (run) await pool.query(`DELETE FROM categories WHERE slug LIKE 'test-shelf-%'`);
  await pool.end();
});
