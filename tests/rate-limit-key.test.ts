/**
 * The rate limiter's key.
 *
 * The independent review measured the live shop accepting more attempts than the
 * ceiling: 11 of the first 11 sign-in attempts against a limit of 10, and one
 * more at attempt 14; 6 of 30 coupon guesses after the ceiling of 12; an order
 * lookup that ran on a second counter in the middle of a 429 streak. A single
 * instance was confirmed, so the counters were being split by the key.
 *
 * These tests drive a real Express app configured the way app.ts configures the
 * shop - `trust proxy 2`, one route per limited action - and assert two things:
 * that a ceiling is enforced exactly, and that no header a caller can write
 * moves the request into a fresh bucket.
 */
import express, { type NextFunction, type Request, type Response } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import {
  clientIp,
  customerLoginKey,
  orderLookupKey,
  rateLimit,
  writeKey,
} from '../src/middleware/rate-limit.js';

/** Cloudflare's published edge, from the list in rate-limit.ts. */
const CLOUDFLARE_EDGE = '104.16.0.5';
/** The proxy in front of the app: not a Cloudflare address. */
const OTHER_EDGE = '198.51.100.7';

interface Limited {
  app: express.Express;
  statuses: (count: number, headers?: Record<string, string>) => Promise<number[]>;
}

/**
 * One limited route, keyed exactly as the shop keys it. The handler answers 401
 * when the attempt was counted and 429 when the ceiling refused it, which is the
 * shape the shop's own routes have.
 */
function limitedRoute(options: { path: string; max: number; key: (req: Request) => string }): Limited {
  const app = express();
  app.set('trust proxy', 2);
  app.use(express.urlencoded({ extended: false }));

  const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: options.max, key: options.key });
  const answer = (_req: Request, res: Response, next: NextFunction): void => {
    if (res.locals.rateLimited) {
      res.status(429).end();
      return;
    }
    res.status(401).end();
    next();
  };

  app.post(options.path, limiter, answer);

  return {
    app,
    async statuses(count, headers = {}) {
      const statuses: number[] = [];
      for (let attempt = 1; attempt <= count; attempt += 1) {
        let call = request(app).post(options.path.replace(':orderNumber', 'SX-261221-JXQK')).type('form');
        for (const [name, value] of Object.entries(headers)) call = call.set(name, value);
        const response = await call.send({ phone: '01000000000', email: 'shopper@store-x.test' });
        statuses.push(response.status);
      }
      return statuses;
    },
  };
}

describe('clientIp', () => {
  it('honours CF-Connecting-IP when the edge in front of us is Cloudflare', async () => {
    // client -> Cloudflare -> Render -> app. The edge wrote CF-Connecting-IP, and
    // the hop Render appended is a Cloudflare address, so the edge is speaking.
    const limited = limitedRoute({ path: '/login', max: 2, key: customerLoginKey });
    const first = await limited.statuses(3, {
      'x-forwarded-for': `203.0.113.10, ${CLOUDFLARE_EDGE}`,
      'cf-connecting-ip': '203.0.113.10',
    });
    expect(first).toEqual([401, 401, 429]);

    // A different visitor behind the same edge has a budget of its own.
    const second = await limited.statuses(1, {
      'x-forwarded-for': `203.0.113.11, ${CLOUDFLARE_EDGE}`,
      'cf-connecting-ip': '203.0.113.11',
    });
    expect(second).toEqual([401]);
  });

  it('does not take CF-Connecting-IP from a hop that is not Cloudflare', async () => {
    // The header is only the edge's word when the edge is Cloudflare. Here the
    // hop in front of us is not, so a caller-written header is ignored and the
    // visitor Express resolved is the key.
    const limited = limitedRoute({ path: '/login', max: 2, key: customerLoginKey });
    const statuses = await limited.statuses(3, {
      'x-forwarded-for': `203.0.113.12, ${OTHER_EDGE}`,
      'cf-connecting-ip': '203.0.113.99',
    });
    // A fresh CF-Connecting-IP on every attempt would have handed out a fresh
    // bucket on every attempt; the ceiling still lands on the third request.
    expect(statuses).toEqual([401, 401, 429]);
  });

  it('resolves the visitor through the two hops the app declares', async () => {
    const app = express();
    app.set('trust proxy', 2);
    app.get('/who', (req, res) => {
      res.json({ ip: clientIp(req), express: req.ip });
    });

    const response = await request(app)
      .get('/who')
      .set('x-forwarded-for', `203.0.113.20, ${CLOUDFLARE_EDGE}`);
    expect(response.body.express).toBe('203.0.113.20');
    expect(response.body.ip).toBe('203.0.113.20');
  });
});

describe('the ceiling is exact', () => {
  it('counts shopper sign-in attempts against the address and the number', async () => {
    const limited = limitedRoute({ path: '/login', max: 10, key: customerLoginKey });
    const statuses = await limited.statuses(13, { 'x-forwarded-for': `203.0.113.30, ${OTHER_EDGE}` });
    expect(statuses.slice(0, 10).every((status) => status === 401)).toBe(true);
    expect(statuses.slice(10)).toEqual([429, 429, 429]);
  });

  it('counts coupon guesses against the address', async () => {
    const limited = limitedRoute({ path: '/checkout/coupon', max: 12, key: writeKey('coupon') });
    const statuses = await limited.statuses(15, { 'x-forwarded-for': `203.0.113.31, ${OTHER_EDGE}` });
    expect(statuses.slice(0, 12).every((status) => status === 401)).toBe(true);
    expect(statuses.slice(12)).toEqual([429, 429, 429]);
  });

  it('counts order lookups against the address and the number', async () => {
    const limited = limitedRoute({ path: '/orders/:orderNumber', max: 20, key: orderLookupKey });
    const statuses = await limited.statuses(23, { 'x-forwarded-for': `203.0.113.32, ${OTHER_EDGE}` });
    expect(statuses.slice(0, 20).every((status) => status === 401)).toBe(true);
    expect(statuses.slice(20)).toEqual([429, 429, 429]);
  });

  it('gives two visitors behind the same proxy a budget each', async () => {
    const limited = limitedRoute({ path: '/checkout/coupon', max: 3, key: writeKey('coupon') });
    expect(await limited.statuses(3, { 'x-forwarded-for': `203.0.113.40, ${OTHER_EDGE}` })).toEqual([401, 401, 401]);
    expect(await limited.statuses(1, { 'x-forwarded-for': `203.0.113.41, ${OTHER_EDGE}` })).toEqual([401]);
    // ...and the first visitor is still out of budget.
    expect(await limited.statuses(1, { 'x-forwarded-for': `203.0.113.40, ${OTHER_EDGE}` })).toEqual([429]);
  });
});

describe('a header the caller writes cannot buy a fresh bucket', () => {
  it('ignores an X-Forwarded-For prefix added in front of the real chain', async () => {
    // A caller that sends "X-Forwarded-For: <something of its own>" has that entry
    // prepended: Cloudflare and Render append behind it. The key must stay the
    // visitor both proxies named, so a different prefix on every attempt is worth
    // nothing.
    const limited = limitedRoute({ path: '/login', max: 5, key: customerLoginKey });
    const statuses: number[] = [];
    for (let attempt = 1; attempt <= 8; attempt += 1) {
      const [status] = await limited.statuses(1, {
        'x-forwarded-for': `192.0.2.${attempt}, 203.0.113.50, ${OTHER_EDGE}`,
        'cf-connecting-ip': `198.51.100.${attempt}`,
      });
      statuses.push(status!);
    }
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429, 429, 429]);
  });

  it('falls back to the socket peer when the request did not come through the chain', async () => {
    // A request straight at the origin carries fewer hops than the deployment
    // declares, so none of its headers can be attributed and the peer is the key.
    const limited = limitedRoute({ path: '/login', max: 4, key: customerLoginKey });
    const statuses: number[] = [];
    for (let attempt = 1; attempt <= 6; attempt += 1) {
      const [status] = await limited.statuses(1, { 'x-forwarded-for': `192.0.2.${100 + attempt}` });
      statuses.push(status!);
    }
    expect(statuses).toEqual([401, 401, 401, 401, 429, 429]);
  });
});
