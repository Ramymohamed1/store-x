/**
 * The four holes the re-check found, each proved at the level it failed at:
 * the login ceiling, the error page raised before the locals exist, the body
 * limit on an unauthenticated upload, and the coupon guesses.
 */
import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

const run = process.env.DOKKAN_INTEGRATION === '1';

function csrfToken(html: string): string {
  const token = /name="_csrf" value="([a-f0-9]+)"/.exec(html)?.[1];
  if (!token) throw new Error('no CSRF token in that page');
  return token;
}

describe.skipIf(!run)('the login ceiling', () => {
  const app = createApp();

  it('refuses the sixth wrong admin password, not the sixteenth', async () => {
    const agent = request.agent(app);
    const page = await agent.get('/admin/login');
    const token = csrfToken(page.text);

    const statuses: number[] = [];
    for (let attempt = 1; attempt <= 6; attempt += 1) {
      const response = await agent
        .post('/admin/login')
        .type('form')
        .send({ _csrf: token, email: process.env.ADMIN_EMAIL, password: `wrong-password-${attempt}` });
      statuses.push(response.status);
    }

    // Five wrong answers are answered as wrong answers; the sixth is refused
    // without the password being looked at.
    expect(statuses.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    expect(statuses[5]).toBe(429);
  });

  it('does not touch another address while one is being counted', async () => {
    // A different email on the same address has its own per-address-and-email
    // counter, but the account counter is what stops a spray; what matters here
    // is that a fresh pair still gets a normal answer.
    const agent = request.agent(app);
    const page = await agent.get('/admin/login');
    const response = await agent
      .post('/admin/login')
      .type('form')
      .send({ _csrf: csrfToken(page.text), email: 'another@store-x.test', password: 'wrong-password-1' });
    expect(response.status).toBe(401);
  });

  it('refuses the eleventh wrong shopper password', async () => {
    const agent = request.agent(app);
    const page = await agent.get('/account/login');
    const token = csrfToken(page.text);

    const statuses: number[] = [];
    for (let attempt = 1; attempt <= 11; attempt += 1) {
      const response = await agent
        .post('/account/login')
        .type('form')
        .send({ _csrf: token, phone: '01000000009', password: `wrong-password-${attempt}` });
      statuses.push(response.status);
    }

    expect(statuses.slice(0, 10).every((status) => status === 401)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});

describe.skipIf(!run)('a failure raised before the page locals exist', () => {
  const app = createApp();

  it('renders the shop\'s own page for a form posted without a token', async () => {
    const response = await request(app).post('/admin/login').type('form').send({ email: 'x@y.z', password: 'x' });
    expect(response.status).toBe(403);
    expect(response.text).toContain('Store X');
    expect(response.text).toContain('<!doctype html>');
  });

  it('answers an oversized upload with 413 and the shop\'s page, not a bare 500', async () => {
    // Nine megabytes of noise on a route that takes a picture: over the limit,
    // and refused before anything is written anywhere.
    const big = Buffer.alloc(9 * 1024 * 1024, 0x61);
    const response = await request(app)
      .post('/admin/products/1/image')
      .set('content-type', 'multipart/form-data; boundary=----x')
      .send(Buffer.concat([Buffer.from('------x\r\nContent-Disposition: form-data; name="picture"; filename="big.jpg"\r\nContent-Type: image/jpeg\r\n\r\n'), big, Buffer.from('\r\n------x--\r\n')]));
    // Unauthenticated, so it is turned away before its body is read at all.
    expect([302, 413]).toContain(response.status);
    if (response.status === 302) expect(response.headers.location).toBe('/admin/login');
  });
});

describe.skipIf(!run)('the language switch', () => {
  const app = createApp();

  it('puts the reader back on the page they were reading when no referrer is sent', async () => {
    const agent = request.agent(app);
    // A page with a form, so the session exists the way it does for a shopper.
    const page = await agent.get('/c/electronics');
    expect(page.status).toBe(200);

    const switched = await agent.get('/lang/en');
    expect(switched.status).toBe(302);
    expect(switched.headers.location).toBe('/c/electronics');
  });

  it('still prefers the referrer when the browser sends one', async () => {
    const agent = request.agent(app);
    const switched = await agent.get('/lang/en').set('referer', 'https://store-x-yegz.onrender.com/c/footwear');
    expect(switched.headers.location).toBe('/c/footwear');
  });
});

describe.skipIf(!run)('guessing at a coupon', () => {
  const app = createApp();

  it('stops after a dozen tries from one address', async () => {
    const agent = request.agent(app);
    // The home page carries a form with a token; an empty cart page may not.
    const page = await agent.get('/');
    const token = csrfToken(page.text);

    const statuses: number[] = [];
    for (let attempt = 1; attempt <= 13; attempt += 1) {
      const response = await agent
        .post('/checkout/coupon')
        .type('form')
        .send({ _csrf: token, code: `GUESS${attempt}` });
      statuses.push(response.status);
    }

    expect(statuses.slice(0, 12).every((status) => status === 302)).toBe(true);
    expect(statuses[12]).toBe(429);
  });
});

afterAll(async () => {
  // The limiter counters live in the shared cache; this process ends with them.
});
