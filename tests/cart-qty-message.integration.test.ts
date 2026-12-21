/**
 * The quantity message a shopper sees.
 *
 * `validation.qty` is the one dictionary entry that carries a placeholder, and
 * the cart controller rendered it without the value: posting a quantity above the
 * cap showed the shopper "يجب أن تكون الكمية بين 1 و{{max}}" - the raw template
 * syntax, in place of the number.
 */
import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { MAX_QTY_PER_LINE } from '../src/config/constants.js';

const run = process.env.DOKKAN_INTEGRATION === '1';

function csrfToken(html: string): string {
  const token = /name="_csrf" value="([a-f0-9]+)"/.exec(html)?.[1];
  if (!token) throw new Error('no CSRF token in that page');
  return token;
}

describe.skipIf(!run)('the quantity error', () => {
  const app = createApp();

  it('names the ceiling instead of the placeholder', async () => {
    const agent = request.agent(app);
    const page = await agent.get('/track');
    const token = csrfToken(page.text);

    // Above the per-line cap, so the validator answers with validation.qty.
    const posted = await agent
      .post('/cart/items')
      .type('form')
      .send({ _csrf: token, variantId: '1', qty: String(MAX_QTY_PER_LINE + 5), redirect: '/cart' });
    expect(posted.status).toBe(302);

    const cart = await agent.get('/cart');
    expect(cart.text).not.toContain('{{max}}');
    expect(cart.text).toContain(`بين 1 و${MAX_QTY_PER_LINE}`);
    // The quantity really was refused: the cart is still empty.
    expect(cart.text).not.toContain('تيشيرت قطن رجالي');
  });

  it('says the same in English', async () => {
    const agent = request.agent(app);
    await agent.get('/lang/en');
    const page = await agent.get('/track');
    const token = csrfToken(page.text);

    await agent
      .post('/cart/items')
      .type('form')
      .send({ _csrf: token, variantId: '1', qty: String(MAX_QTY_PER_LINE + 5), redirect: '/cart' })
      .expect(302);

    const cart = await agent.get('/cart');
    expect(cart.text).not.toContain('{{max}}');
    expect(cart.text).toContain(`Quantity must be between 1 and ${MAX_QTY_PER_LINE}`);
  });
});

afterAll(async () => {
  await pool.end();
});
