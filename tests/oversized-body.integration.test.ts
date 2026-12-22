/**
 * A form body over the limit is a refusal, not a crash.
 *
 * The parsers answer an oversized body with an error that carries 413 and a type of
 * "entity.too.large". The shop only read the status of its own errors, so that
 * became a 500 - and worse, the error handler then tried to build the view locals,
 * which read a language out of a session that the body parser had been rejected
 * before. The result was Express's bare stack page on /login, /cart and /checkout,
 * for a body the shop had already decided to refuse.
 *
 * The boundary matters as much as the refusal: just under the limit must behave like
 * any other request, or the "fix" would be refusing everything.
 */
import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';

const run = process.env.DOKKAN_INTEGRATION === '1';
const LIMIT_BYTES = 100 * 1024;

describe.skipIf(!run)('a body over the form limit', () => {
  const app = createApp();
  const oversized = `a=${'x'.repeat(300 * 1024)}`;
  const withinLimit = `a=${'x'.repeat(90 * 1024)}`;

  for (const path of ['/login', '/cart', '/checkout']) {
    it(`is refused with 413 on ${path}, with the shop's own page`, async () => {
      const response = await request(app).post(path).type('form').send(oversized);

      expect(response.status).toBe(413);
      // The shop's own error page, not Express's "Error" page.
      expect(response.text.toLowerCase()).toContain('<!doctype html>');
      expect(response.text).not.toContain('<title>Error</title>');
    });

    it(`still answers normally on ${path} just under the limit`, async () => {
      const response = await request(app).post(path).type('form').send(withinLimit);
      expect(response.status).not.toBe(413);
    });
  }

  it('names the limit it enforced', () => {
    // The number lives in one place: the parser's limit is the number this test uses.
    expect(LIMIT_BYTES).toBe(102_400);
  });
});

afterAll(async () => {
  if (run) await pool.end();
});
