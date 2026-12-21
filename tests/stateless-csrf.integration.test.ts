/**
 * An anonymous read writes nothing.
 *
 * The CSRF token used to live in the session, so the token had to exist before a
 * page could render a form: a first visit took an INSERT into the session store and
 * every request after it an UPDATE, on a free-tier Postgres. `saveUninitialized:
 * false` could not help, because something really was being put in the session.
 *
 * The token now lives in a signed cookie of its own. These tests count what the
 * server writes: no session row for a visitor who only reads, a CSRF cookie
 * instead, and the same refusals when a request arrives without a valid token.
 */
import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';

const run = process.env.DOKKAN_INTEGRATION === '1';

async function sessionRows(): Promise<number> {
  const result = await pool.query<{ count: string }>('SELECT count(*)::text AS count FROM session');
  return Number(result.rows[0]?.count ?? '0');
}

describe.skipIf(!run)('a visitor who only reads', () => {
  const app = createApp();

  it('leaves no session row behind', async () => {
    const before = await sessionRows();

    for (let visit = 1; visit <= 5; visit += 1) {
      await request(app).get('/').expect(200);
      await request(app).get('/shop').expect(200);
    }

    expect(await sessionRows()).toBe(before);
  });

  it('is given a CSRF cookie instead of a session cookie', async () => {
    const response = await request(app).get('/').expect(200);
    const cookies = ([] as string[]).concat(response.headers['set-cookie'] ?? []);

    expect(cookies.some((cookie) => cookie.startsWith('storex.csrf='))).toBe(true);
    expect(cookies.some((cookie) => cookie.startsWith('storex.sid='))).toBe(false);
  });

  it('still gets a token in every form', async () => {
    const response = await request(app).get('/track').expect(200);
    expect(response.text).toMatch(/name="_csrf" value="[a-f0-9]{64}"/);
  });
});

describe.skipIf(!run)('a request that carries the wrong token', () => {
  const app = createApp();

  it('is refused when the token is not the one the cookie carries', async () => {
    const agent = request.agent(app);
    await agent.get('/track');

    const response = await agent
      .post('/cart/items')
      .type('form')
      .send({ _csrf: 'f'.repeat(64), variantId: '1', qty: '1' });

    expect(response.status).toBe(403);
  });

  it('is refused when there is no token at all', async () => {
    const response = await request(app).post('/cart/items').type('form').send({ variantId: '1', qty: '1' });
    expect(response.status).toBe(403);
  });

  it('is refused when the cookie was edited', async () => {
    // No cookie jar: the only cookie on this request is the forged one, so what is
    // tested is the signature and not which cookie the jar happened to send.
    const page = await request(app).get('/track');
    const token = /name="_csrf" value="([a-f0-9]{64})"/.exec(page.text)?.[1];
    expect(token).toBeTruthy();

    const response = await request(app)
      .post('/cart/items')
      .set('Cookie', `storex.csrf=${token}.${'0'.repeat(64)}`)
      .type('form')
      .send({ _csrf: token, variantId: '1', qty: '1' });

    expect(response.status).toBe(403);
  });
});

afterAll(async () => {
  await pool.end();
});
