/**
 * A picture a merchant uploads has to reach the grid, not only the product page.
 * The card used to prefer the seeded cut-out whenever one existed for the slug,
 * so a new photograph showed up on /p/<slug> and nowhere else.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { invalidateCatalog } from '../src/lib/cache.js';

const run = process.env.DOKKAN_INTEGRATION === '1';
const slug = 'portable-speaker';
const uploaded = 'https://res.cloudinary.com/zug5mt9h/image/upload/v1797467884/store-x/products/portable-speaker.jpg';
let original = '';

describe.skipIf(!run)('a picture uploaded in the admin', () => {
  const app = createApp();

  beforeAll(async () => {
    const row = await pool.query<{ image_path: string }>(`SELECT image_path FROM products WHERE slug = $1`, [slug]);
    original = row.rows[0]!.image_path;
    await pool.query(`UPDATE products SET image_path = $2 WHERE slug = $1`, [slug, uploaded]);
    // What the admin write does: the catalogue cache is versioned, not stale.
    await invalidateCatalog();
  });

  it('reaches the listing card, with the card-sized transformation, instead of the cut-out', async () => {
    const category = await pool.query<{ slug: string }>(`SELECT c.slug FROM categories c JOIN products p ON p.category_id = c.id WHERE p.slug = $1`, [slug]);
    const page = await request(app).get(`/c/${category.rows[0]!.slug}`);
    expect(page.status).toBe(200);

    // The card asks for its own size, so the stored URL appears transformed
    // rather than verbatim; what matters is that it is the uploaded file.
    expect(page.text).toContain('res.cloudinary.com/zug5mt9h/image/upload/f_webp,w_800,c_limit/v1797467884/store-x/products/portable-speaker.jpg');
    expect(page.text).not.toContain(`/img/cut/${slug}.png`);
  });

  it('and the product page, and the hero when that product is on it', async () => {
    const product = await request(app).get(`/p/${slug}`);
    expect(product.status).toBe(200);
    expect(product.text).toContain(uploaded);
    expect(product.text).not.toContain(`/img/cut/${slug}.png`);

    const home = await request(app).get('/');
    expect(home.status).toBe(200);
    expect(home.text).not.toContain(`/img/cut/${slug}.png`);
  });
});

afterAll(async () => {
  if (run && original) {
    await pool.query(`UPDATE products SET image_path = $2 WHERE slug = $1`, [slug, original]);
  }
  await pool.end();
});
