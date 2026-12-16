/**
 * HTTP-level smoke tests through the real app: routing, sessions, CSRF, and the
 * fact that the pages actually render. Needs a database with seed data.
 */
import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { LEAD_PRODUCT_SLUG } from '../src/config/constants.js';
import { assetVersion } from '../src/lib/assets.js';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { cache, catalogKey } from '../src/lib/cache.js';

const run = process.env.DOKKAN_INTEGRATION === '1';

describe.skipIf(!run)('the shop over HTTP', () => {
  const app = createApp();

  it('renders the storefront in Arabic by default', async () => {
    const response = await request(app).get('/');
    expect(response.status).toBe(200);
    expect(response.text).toContain('dir="rtl"');
    expect(response.text).toContain('Store X');
  });

  it('versions the stylesheet, so a deploy cannot serve the last build\'s CSS', async () => {
    const page = await request(app).get('/');
    expect(page.status).toBe(200);

    // The page itself always revalidates: it is what points at the new URLs.
    expect(page.headers['cache-control']).toBe('no-cache');

    const versioned = page.text.match(/\/css\/store\.css\?v=([a-f0-9]{10})/);
    expect(versioned).toBeTruthy();
    const version = versioned![1]!;
    expect(version).toBe(assetVersion('/css/store.css'));

    // That exact URL is immutable, because its bytes can never change again.
    const css = await request(app).get(`/css/store.css?v=${version}`);
    expect(css.status).toBe(200);
    expect(css.headers['cache-control']).toBe('public, max-age=31536000, immutable');

    // A page cached before versioning asks for the bare path; it revalidates.
    const bare = await request(app).get('/css/store.css');
    expect(bare.status).toBe(200);
    expect(bare.headers['cache-control']).toBe('no-cache');
  });

  it('opens on the shop itself, and leads with the product the constants name', async () => {
    const response = await request(app).get('/');
    expect(response.status).toBe(200);

    // The first screen is the identity screen: the shop, three products from
    // three categories, and one way in.
    expect(response.text).toContain('class="hero"');
    expect(response.text).toContain('data-open-shop');
    expect(response.text).toContain('data-hero-dots');
    expect(response.text).toContain('hero__item--centre');
    expect(response.text).toContain('hero__item--upper');
    expect(response.text).toContain('hero__item--lower');

    // The lead product comes from LEAD_PRODUCT_SLUG, not from the template, so
    // pointing the shop at another product is a one-line change in the config.
    expect(response.text).toContain(`/p/${LEAD_PRODUCT_SLUG}`);
    expect(response.text).toContain('id="shop"');
  });

  it('serves a product page with its size variants', async () => {
    const response = await request(app).get('/p/leather-loafers');
    expect(response.status).toBe(200);
    expect(response.text).toContain('لوفر جلد');
    expect(response.text).toContain('٤٢');
  });

  it('refuses every admin page to a session that is not signed in', async () => {
    const agent = request.agent(app);
    const adminPages = ['/admin', '/admin/orders', '/admin/orders/1', '/admin/products', '/admin/products/new'];

    for (const path of adminPages) {
      const response = await agent.get(path);
      expect(response.status, path).toBe(302);
      expect(response.headers.location, path).toBe('/admin/login');
    }
  });

  it('refuses every admin write to a session that is not signed in', async () => {
    const agent = request.agent(app);
    const writes = [
      '/admin/orders/1/status',
      '/admin/products',
      '/admin/products/1',
      '/admin/products/1/variants',
      '/admin/products/1/variants/1',
    ];

    for (const path of writes) {
      const response = await agent.post(path).type('form').send({});
      // Refused either by the CSRF layer or by the role guard; what matters is
      // that nothing was changed and no admin page came back.
      expect([302, 403], path).toContain(response.status);
      expect(response.text, path).not.toContain('admin/dashboard');
    }
  });

  it('returns 404 for a product that does not exist', async () => {
    const response = await request(app).get('/p/does-not-exist');
    expect(response.status).toBe(404);
  });

  it('switches language and flips the direction', async () => {
    const agent = request.agent(app);
    await agent.get('/lang/en');
    const response = await agent.get('/');
    expect(response.text).toContain('dir="ltr"');
    expect(response.text).toContain('Cash on delivery');
  });

  it('keeps the admin area behind the login', async () => {
    const response = await request(app).get('/admin');
    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('/admin/login');
  });

  it('rejects a POST without a CSRF token', async () => {
    const response = await request(app).post('/cart/items').type('form').send({ variantId: '1', qty: '1' });
    expect(response.status).toBe(403);
  });

  it('adds to the cart and shows it back', async () => {
    const agent = request.agent(app);
    const track = await agent.get('/track');
    const token = /name="_csrf" value="([a-f0-9]+)"/.exec(track.text)?.[1];
    expect(token).toBeTruthy();

    const added = await agent
      .post('/cart/items')
      .type('form')
      .send({ _csrf: token, variantId: '1', qty: '1', redirect: '/cart' });
    expect(added.status).toBe(302);

    const cart = await agent.get('/cart');
    expect(cart.text).toContain('تيشيرت قطن رجالي');
  });


  it('gives the product photograph a close-up the script can open', async () => {
    const response = await request(app).get('/p/portable-speaker');
    expect(response.status).toBe(200);
    expect(response.text).toContain('data-focus-open');
    expect(response.text).toContain('role="dialog"');
    // this product has a cut-out, so the close-up floats it rather than framing it
    expect(response.text).toContain('data-focus-cut="true"');
    expect(response.text).toContain('/img/cut/portable-speaker.png');
  });

  it('falls back to the photograph when a product has no cut-out', async () => {
    const response = await request(app).get('/p/chino-trousers');
    expect(response.status).toBe(200);
    expect(response.text).toContain('data-focus-cut="false"');
  });

  it('renders the home page when the cache still holds the previous payload shape', async () => {
    // A deploy that changes a cached payload's shape leaves the old entry behind
    // for the rest of its life. The page has to rebuild it, not fail on it.
    await cache.set(await catalogKey('home'), { products: [] }, 300);

    const response = await request(app).get('/');
    expect(response.status).toBe(200);
    expect(response.text).toContain('Store X');
  });
});

describe.skipIf(!run)('both languages', () => {
  const app = createApp();

  it('renders the product page in English with the direction flipped', async () => {
    const agent = request.agent(app);
    await agent.get('/lang/en');
    const page = await agent.get('/p/leather-loafers');
    expect(page.status).toBe(200);
    expect(page.text).toContain('dir="ltr"');
    expect(page.text).toContain('Leather loafers');
    expect(page.text).toContain('42');
    expect(page.text).not.toContain('لوفر جلد');
  });

  it('remembers the language across requests', async () => {
    const agent = request.agent(app);
    await agent.get('/lang/en');
    expect((await agent.get('/')).text).toContain('dir="ltr"');
    expect((await agent.get('/cart')).text).toContain('dir="ltr"');
    await agent.get('/lang/ar');
    expect((await agent.get('/cart')).text).toContain('dir="rtl"');
  });

  it('serves the admin in English, sidebar included', async () => {
    const agent = request.agent(app);
    await agent.get('/lang/en');
    const loginPage = await agent.get('/admin/login');
    const token = /name="_csrf" value="([a-f0-9]+)"/.exec(loginPage.text)?.[1];
    expect(token).toBeTruthy();

    const login = await agent
      .post('/admin/login')
      .type('form')
      .send({ _csrf: token, email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
    expect(login.status).toBe(302);

    const dashboard = await agent.get('/admin');
    expect(dashboard.status).toBe(200);
    expect(dashboard.text).toContain('dir="ltr"');
    expect(dashboard.text).toContain('Overview');
    expect(dashboard.text).toContain('Orders today');
    expect(dashboard.text).toContain('Products');

    const orders = await agent.get('/admin/orders');
    expect(orders.text).toContain('Filter by status');
    expect(orders.text).toContain('All statuses');
  });
});

afterAll(async () => {
  await pool.end();
});
