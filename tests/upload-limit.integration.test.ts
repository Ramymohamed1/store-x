/**
 * An upload over the limit, from an admin who is actually signed in: the body is
 * read (this is the route that reads one), and the refusal is a 413 with the
 * shop's own page rather than a bare 500.
 */
import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';

const run = process.env.DOKKAN_INTEGRATION === '1';

function csrfToken(html: string): string {
  const token = /name="_csrf" value="([a-f0-9]+)"/.exec(html)?.[1];
  if (!token) throw new Error('no CSRF token in that page');
  return token;
}

describe.skipIf(!run)('an oversized upload from a signed-in admin', () => {
  const app = createApp();

  it('answers 413 with the shop\'s own page', async () => {
    const agent = request.agent(app);
    await agent.get('/lang/en');
    const loginPage = await agent.get('/admin/login');
    const login = await agent.post('/admin/login').type('form').send({
      _csrf: csrfToken(loginPage.text),
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    });
    expect(login.status).toBe(302);

    // A product page carries the token the upload form would send.
    const edit = await agent.get('/admin/products/1/edit');
    const token = csrfToken(edit.text);

    const big = Buffer.alloc(9 * 1024 * 1024, 0x61);
    const response = await agent
      .post('/admin/products/1/image')
      .field('_csrf', token)
      .attach('picture', big, { filename: 'big.jpg', contentType: 'image/jpeg' });

    expect(response.status).toBe(413);
    expect(response.text).toContain('That file is too large');
    expect(response.text).toContain('Store X');
  });
});


afterAll(async () => {
  await pool.end();
});
