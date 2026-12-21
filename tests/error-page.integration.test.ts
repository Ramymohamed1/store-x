/**
 * The pages the shop renders when something is refused.
 *
 * A rejection raised before attachLocals has run - a CSRF failure, an oversized
 * upload - used to render through head.ejs without the locals head.ejs reads, and
 * threw "storeProfile is not defined". So the answer to a refused form was
 * Express's stack trace instead of the shop's own page: worse than the control
 * being absent, because it tells the visitor a stack exists and where it lives.
 */
import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { env } from '../src/config/env.js';

const run = process.env.DOKKAN_INTEGRATION === '1';

describe.skipIf(!run)('a refused request answers with the shop\'s own page', () => {
  const app = createApp();

  it('renders the 403 page for a form posted without a CSRF token', async () => {
    const response = await request(app)
      .post('/cart/items')
      .type('form')
      .send({ variantId: '1', qty: '1' });

    expect(response.status).toBe(403);
    // The page, not a stack trace.
    expect(response.text).toContain('<!doctype html>');
    expect(response.text).toContain('Store X');
    expect(response.text).not.toContain('ReferenceError');
    expect(response.text).not.toContain('storeProfile is not defined');
    expect(response.text).not.toContain('at eval');
  });

  it('still writes the catalogue profile into the document', async () => {
    const response = await request(app).post('/cart/items').type('form').send({ variantId: '1', qty: '1' });
    expect(response.status).toBe(403);
    expect(response.text).toContain(`data-store="${env.STORE_PROFILE}"`);
  });

  it('renders the 404 page for a path that does not exist', async () => {
    const response = await request(app).get('/this-path-does-not-exist');
    expect(response.status).toBe(404);
    expect(response.text).toContain('<!doctype html>');
    expect(response.text).toContain('Store X');
    expect(response.text).not.toContain('ReferenceError');
  });

  it('renders the 403 page in English when the visitor switched language', async () => {
    // The error path resolves the language from the cookie, so a rejection is
    // never answered in a language the shopper is not reading.
    const agent = request.agent(app);
    await agent.get('/lang/en');
    const response = await agent.post('/cart/items').type('form').send({ variantId: '1', qty: '1' });
    expect(response.status).toBe(403);
    expect(response.text).toContain('dir="ltr"');
    expect(response.text).not.toContain('ReferenceError');
  });
});

afterAll(async () => {
  await pool.end();
});
