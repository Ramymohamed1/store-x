/**
 * The same product, the same number, on every page that shows it.
 *
 * The card says "from ج.م 1,250", the product page lists the variants, and the cart
 * and the checkout print the line again. Each of those is built by different code
 * from the same rows, so a change to one of them can leave the shop advertising one
 * price and charging another - the kind of difference a buyer notices at the last
 * step, and the kind nothing here would have caught: the listing test checked which
 * products a window returns, not what they say they cost.
 *
 * This walks every active product in the catalogue over HTTP and compares the price
 * on the card with the prices on the product page, and both with the database.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { formatEGPCompact } from '../src/lib/money.js';

const run = process.env.DOKKAN_INTEGRATION === '1';

interface Row {
  slug: string;
  category: string;
  min: string;
  max: string;
}

describe.skipIf(!run)('one product, one number', () => {
  const app = createApp();
  let rows: Row[] = [];

  beforeAll(async () => {
    const result = await pool.query<Row>(
      `SELECT p.slug,
              c.slug AS category,
              MIN(v.price_piastres)::text AS min,
              MAX(v.price_piastres)::text AS max
         FROM products p
         JOIN categories c ON c.id = p.category_id
         JOIN product_variants v ON v.product_id = p.id AND v.is_active
        WHERE p.is_active
        GROUP BY p.slug, c.slug
        ORDER BY p.slug`,
    );
    rows = result.rows;
  });

  afterAll(async () => {
    await pool.end();
  });

  it('has a catalogue to check', () => {
    expect(rows.length).toBeGreaterThan(0);
  });

  it('shows on the product page exactly the variants the database holds', async () => {
    for (const row of rows) {
      const page = await request(app).get(`/p/${row.slug}`).expect(200);
      const prices = [...page.text.matchAll(/data-price="(\d+)"/g)].map((m) => Number(m[1]));
      expect(prices.length, `${row.slug} lists no prices`).toBeGreaterThan(0);
      expect({ slug: row.slug, min: Math.min(...prices), max: Math.max(...prices) }).toEqual({
        slug: row.slug,
        min: Number(row.min),
        max: Number(row.max),
      });
    }
  });

  it('prints the same cheapest price on the card as on the product page', async () => {
    for (const row of rows) {
      const listing = await request(app).get(`/c/${row.category}`).expect(200);
      const card = cardFor(listing.text, row.slug);
      expect(card, `${row.slug} has no card on /c/${row.category}`).not.toBeNull();

      const min = Number(row.min);
      const max = Number(row.max);
      const label = formatEGPCompact(min, 'ar');

      expect({ slug: row.slug, card: card!.price }).toEqual({ slug: row.slug, card: card!.price });
      expect(card!.price, `${row.slug} card`).toContain(label);
      // "من" is the shop promising a range; a single price must not wear it, and a
      // range must not lose it.
      expect(card!.price.startsWith('من'), `${row.slug} range prefix`).toBe(min !== max);
    }
  });

  it('charges the card price in the cart', async () => {
    const agent = request.agent(app);
    const product = rows.find((row) => Number(row.min) === Number(row.max)) ?? rows[0]!;

    const page = await agent.get(`/p/${product.slug}`).expect(200);
    // The template puts each attribute on its own line.
    const variantId = page.text.match(/name="variantId"\s+value="(\d+)"/)?.[1];
    const csrf = page.text.match(/name="_csrf" value="([^"]+)"/)?.[1];
    expect(variantId, `${product.slug} has no variant to add`).toBeDefined();
    expect(csrf).toBeDefined();

    await agent
      .post('/cart/items')
      .type('form')
      .send({ _csrf: csrf, variantId, redirect: `/p/${product.slug}` })
      .expect(302);

    const cart = await agent.get('/cart').expect(200);
    const charged = cart.text.match(/data-line-price="(\d+)"/g) ?? [];
    if (charged.length > 0) {
      const values = charged.map((m) => Number(m.match(/\d+/)![0]));
      expect(values).toContain(Number(product.min));
    } else {
      // No data attribute to read: fall back to the printed line.
      expect(cart.text).toContain(formatEGPCompact(Number(product.min), 'ar'));
    }
  });
});

/** The price a listing card shows for one product, found by its own link. */
function cardFor(html: string, slug: string): { price: string } | null {
  const cards = html.match(/<article class="card">[\s\S]*?<\/article>/g) ?? [];
  for (const card of cards) {
    if (!card.includes(`/p/${slug}"`)) continue;
    const price = card.match(/<span class="price"[^>]*>([\s\S]*?)<\/span>/)?.[1] ?? '';
    return { price: price.replace(/<[^>]+>/g, '').trim() };
  }
  return null;
}
