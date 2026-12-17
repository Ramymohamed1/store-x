/**
 * The price window on a listing page, over HTTP: the right products, the count
 * that matches them, a window typed backwards, nonsense ignored, and a window
 * that matches nothing saying so.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';

const run = process.env.DOKKAN_INTEGRATION === '1';

/** Every active product whose price range touches [min, max] piastres. */
async function expectedSlugs(minPiastres: number, maxPiastres: number, categorySlug?: string) {
  const { rows } = await pool.query<{ slug: string }>(
    `SELECT p.slug
       FROM products p
       JOIN categories c ON c.id = p.category_id
       JOIN product_variants v ON v.product_id = p.id AND v.is_active
      WHERE p.is_active
        ${categorySlug ? 'AND c.slug = $3' : ''}
      GROUP BY p.slug
     HAVING MIN(v.price_piastres) <= $2 AND MAX(v.price_piastres) >= $1
      ORDER BY p.slug`,
    categorySlug ? [minPiastres, maxPiastres, categorySlug] : [minPiastres, maxPiastres],
  );
  return rows.map((row) => row.slug);
}

describe.skipIf(!run)('the price window on a listing', () => {
  const app = createApp();
  const min = 300;
  const max = 900;
  // English, because these assertions read the page the way a shopper does.
  const shop = () => request.agent(app);
  let agent: ReturnType<typeof shop>;

  beforeAll(async () => {
    agent = shop();
    await agent.get('/lang/en');
  });

  it('shows the products that can be bought inside the window, and the count of them', async () => {
    const expected = await expectedSlugs(min * 100, max * 100);
    expect(expected.length).toBeGreaterThan(0);

    const page = await agent.get('/shop').query({ min, max });
    expect(page.status).toBe(200);
    expect(page.text).toContain(`${expected.length} products`);
    for (const slug of expected) expect(page.text).toContain(`/p/${slug}`);

    // Something outside the window is not on the page.
    const outside = await pool.query<{ slug: string }>(
      `SELECT p.slug FROM products p JOIN product_variants v ON v.product_id = p.id
        WHERE p.is_active AND v.is_active GROUP BY p.slug HAVING MIN(v.price_piastres) > $1 LIMIT 1`,
      [max * 100],
    );
    if (outside.rows[0]) expect(page.text).not.toContain(`/p/${outside.rows[0].slug}`);
  });

  it('reads a window typed the wrong way round as the window that was meant', async () => {
    const straight = await agent.get('/shop').query({ min, max });
    const backwards = await agent.get('/shop').query({ min: max, max: min });
    expect(backwards.status).toBe(200);
    const expected = await expectedSlugs(min * 100, max * 100);
    for (const slug of expected) expect(backwards.text).toContain(`/p/${slug}`);
    expect(backwards.text).toContain(`/p/${expected[0]}`);
    expect(straight.text.length).toBeGreaterThan(0);
  });

  it('ignores a bound that is not an amount', async () => {
    const total = await pool.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM products WHERE is_active`,
    );
    const page = await agent.get('/shop').query({ min: 'cheap', max: '' });
    expect(page.status).toBe(200);
    expect(page.text).toContain(total.rows[0]!.count);
  });

  it('keeps the window when the category page is the one filtered', async () => {
    const expected = await expectedSlugs(min * 100, max * 100, 'clothing');
    const page = await agent.get('/c/clothing').query({ min, max });
    expect(page.status).toBe(200);
    for (const slug of expected) expect(page.text).toContain(`/p/${slug}`);
  });

  it('says so, with a way out, when nothing falls in the window', async () => {
    const page = await agent.get('/shop').query({ min: 500000, max: 600000 });
    expect(page.status).toBe(200);
    expect(page.text).toContain('Nothing in that price range');
    expect(page.text).toContain('Clear filter');
  });
});

afterAll(async () => {
  await pool.end();
});
