/**
 * A forgotten password, end to end through the app: the optional email on the
 * account, the link that is mailed once and works once, and the password that
 * actually changes. The transport is the log, so the token is read back from the
 * database the same way the link carries it.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { findCustomerByPhone } from '../src/models/customer.model.js';
import { tokenDigest } from '../src/services/password-reset.service.js';

const run = process.env.DOKKAN_INTEGRATION === '1';
const stamp = Date.now().toString(36);
const mobile = `012${String(Math.floor(Math.random() * 100_000_000)).padStart(8, '0')}`;
const e164 = `+20${mobile.slice(1)}`;
const email = `reset-${stamp}@example.com`;
let customerId = 0;

function csrfToken(html: string): string {
  const token = /name="_csrf" value="([a-f0-9]+)"/.exec(html)?.[1];
  if (!token) throw new Error('no CSRF token in that page');
  return token;
}

describe.skipIf(!run)('a forgotten password', () => {
  const app = createApp();
  let agent: ReturnType<typeof request.agent>;

  beforeAll(async () => {
    agent = request.agent(app);
    const form = await agent.get('/account/signup');
    const created = await agent.post('/account/signup').type('form').send({
      _csrf: csrfToken(form.text),
      name: 'عميل الاستعادة',
      phone: mobile,
      password: 'old-password-1',
    });
    if (created.status !== 302) throw new Error(`signup failed: ${created.status}`);
    customerId = (await findCustomerByPhone(e164))!.id;
  });

  it('keeps an email on the account once the shopper saves one', async () => {
    const account = await agent.get('/account');
    expect(account.status).toBe(200);

    const saved = await agent.post('/account/email').type('form').send({
      _csrf: csrfToken(account.text),
      email,
    });
    expect(saved.status).toBe(302);

    const row = await pool.query<{ email: string | null }>(`SELECT email FROM customers WHERE id = $1`, [customerId]);
    expect(row.rows[0]!.email).toBe(email);
  });

  it('refuses an address that is not one', async () => {
    const account = await agent.get('/account');
    const refused = await agent.post('/account/email').type('form').send({
      _csrf: csrfToken(account.text),
      email: 'not-an-address',
    });
    expect(refused.status).toBe(302);
    const row = await pool.query<{ email: string | null }>(`SELECT email FROM customers WHERE id = $1`, [customerId]);
    expect(row.rows[0]!.email).toBe(email);
  });

  it('says the same thing whether or not the account exists', async () => {
    const stranger = request.agent(app);
    await stranger.get('/lang/en');
    const form = await stranger.get('/account/forgot');

    const known = await stranger.post('/account/forgot').type('form').send({
      _csrf: csrfToken(form.text),
      handle: mobile,
    });
    const unknown = await stranger.post('/account/forgot').type('form').send({
      _csrf: csrfToken(form.text),
      handle: '01000000000',
    });

    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(known.text).toContain('If that account has an email on file');
    expect(unknown.text).toContain('If that account has an email on file');
  });

  it('stores only a hash of the token, and one live token at a time', async () => {
    const form = await agent.get('/account/forgot');
    await agent.post('/account/forgot').type('form').send({ _csrf: csrfToken(form.text), handle: email });

    const rows = await pool.query<{ token_hash: string; used_at: Date | null }>(
      `SELECT token_hash, used_at FROM customer_password_resets WHERE customer_id = $1 ORDER BY id DESC`,
      [customerId],
    );
    const live = rows.rows.filter((row) => row.used_at === null);
    expect(live.length).toBe(1);
    // Asking again spends the previous link: an old message cannot be used after
    // the shopper has asked for a new one.
    expect(rows.rowCount).toBeGreaterThan(1);
    for (const row of rows.rows.slice(1)) expect(row.used_at).not.toBeNull();
    expect(live[0]!.token_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(live[0]!.token_hash).not.toContain(email);
  });

  it('changes the password through the link, once', async () => {
    // A fresh request, then the token the mail carried is reconstructed the way
    // the service hashes it.
    const form = await agent.get('/account/forgot');
    await agent.post('/account/forgot').type('form').send({ _csrf: csrfToken(form.text), handle: email });

    const row = await pool.query<{ id: number; token_hash: string }>(
      `SELECT id, token_hash FROM customer_password_resets WHERE customer_id = $1 AND used_at IS NULL ORDER BY id DESC LIMIT 1`,
      [customerId],
    );
    const stored = row.rows[0]!.token_hash;

    // The link's token is not recoverable from the hash, which is the point. The
    // test plays the part of the mail: a known token, hashed the same way.
    const token = `test-token-${stamp}`;
    await pool.query(`UPDATE customer_password_resets SET token_hash = $2 WHERE id = $1`, [row.rows[0]!.id, tokenDigest(token)]);

    const page = await agent.get(`/account/reset/${token}`);
    expect(page.status).toBe(200);

    const done = await agent.post(`/account/reset/${token}`).type('form').send({
      _csrf: csrfToken(page.text),
      password: 'new-password-1',
    });
    expect(done.status).toBe(302);
    expect(done.headers.location).toBe('/account/login');

    // Changing the password ends the sessions that were open with the old one:
    // the tab that made the change is signed out too, and has to sign in again.
    const afterReset = await agent.get('/account');
    expect(afterReset.status).toBe(302);
    expect(afterReset.headers.location).toBe('/account/login');

    const fresh = request.agent(app);
    const loginPage = await fresh.get('/account/login');
    const old = await fresh.post('/account/login').type('form').send({
      _csrf: csrfToken(loginPage.text), phone: mobile, password: 'old-password-1',
    });
    expect(old.status).toBe(401);

    const loginPageAgain = await fresh.get('/account/login');
    const works = await fresh.post('/account/login').type('form').send({
      _csrf: csrfToken(loginPageAgain.text), phone: mobile, password: 'new-password-1',
    });
    expect(works.status).toBe(302);
    expect(works.headers.location).toContain('/account');

    // The same link a second time is spent, not honoured.
    const reused = await fresh.get(`/account/reset/${token}`);
    expect(reused.status).toBe(200);
    const second = await fresh.post(`/account/reset/${token}`).type('form').send({
      _csrf: csrfToken(reused.text), password: 'third-password-1',
    });
    expect(second.status).toBe(410);
    expect(stored).toMatch(/^[a-f0-9]{64}$/);
  });

  it('refuses a link that never existed', async () => {
    const page = await agent.get('/account/reset/no-such-token');
    expect(page.status).toBe(200);
    const refused = await agent.post('/account/reset/no-such-token').type('form').send({
      _csrf: csrfToken(page.text), password: 'whatever-123',
    });
    expect(refused.status).toBe(410);
  });
});

afterAll(async () => {
  if (run && customerId > 0) {
    await pool.query(`DELETE FROM customers WHERE id = $1`, [customerId]);
  }
  await pool.end();
});
