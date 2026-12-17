import type { NextFunction, Request, Response } from 'express';
import { cache } from '../lib/cache.js';
import { logger } from '../lib/logger.js';

/**
 * Attempt counter for the admin login, in the shared cache.
 *
 * The counter is per IP and per email, and it lives in Redis when Redis is
 * configured, so two instances behind a load balancer cannot be played against
 * each other by alternating requests. When the cache is unavailable the counter
 * falls back to process memory, which is weaker across instances but never
 * fails the request: a login page that 500s is worse than one that counts
 * attempts locally.
 */
export function rateLimit(options: { windowMs: number; max: number; key: (req: Request) => string }) {
  return async function limiter(req: Request, res: Response, next: NextFunction): Promise<void> {
    const ttlSeconds = Math.ceil(options.windowMs / 1000);
    const key = `rate:${options.key(req)}`;

    try {
      const count = await cache.incr(key, ttlSeconds);
      res.locals.attemptCount = Math.max(Number(res.locals.attemptCount ?? 0), count);
      // Two limiters are chained on the login routes - one per address, one per
      // account - and either of them saying "too many" has to stick. Assigning
      // here would let the second, wider counter overwrite the first verdict and
      // quietly hand the per-address ceiling back to the attacker.
      res.locals.rateLimited = count > options.max || res.locals.rateLimited === true;
    } catch (error) {
      // Never block a request because the counter failed, but never undo a
      // verdict another limiter in the chain has already reached either.
      logger.warn('rate limit counter unavailable, allowing the request', error);
    }

    next();
  };
}

/**
 * The visitor's own address, not the proxy's.
 *
 * The chain is client -> Cloudflare -> Render -> app. `trust proxy` is set to
 * match that, and Cloudflare's own header is preferred when it is present: it is
 * the only hop that sees the client directly. Reading it here keeps every key in
 * this file on the same address, and the resolved address is logged once per
 * request in development so it can be seen rather than assumed.
 */
export function clientIp(req: Request): string {
  const cf = req.get('cf-connecting-ip');
  if (cf && cf.trim() !== '') return cf.trim();
  return req.ip ?? 'unknown';
}

/** Counts a request and answers 429 itself, for routes that are not forms. */
export function rateLimitGuard(options: { windowMs: number; max: number; key: (req: Request) => string }) {
  const counter = rateLimit(options);
  return async function guard(req: Request, res: Response, next: NextFunction): Promise<void> {
    await counter(req, res, () => undefined);
    if (res.locals.rateLimited) {
      res.status(429).render('errors/429', { title: res.locals.t('errors.429Title') });
      return;
    }
    next();
  };
}

export function loginKey(req: Request): string {
  const email = typeof req.body?.email === 'string' ? req.body.email.toLowerCase() : '';
  return `${clientIp(req)}:${email}`;
}

/**
 * Shopper sign-in is counted per IP and per phone number, so one attacker cannot
 * walk a list of numbers from one address, and one number cannot be guessed at from
 * many addresses as cheaply.
 */
export function customerLoginKey(req: Request): string {
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.replace(/\D/g, '') : '';
  return `customer:${clientIp(req)}:${phone}`;
}

/**
 * The same attempt counted on the account alone, from any address, with a wider
 * ceiling. The per-IP counter stops one machine spraying; this one stops one
 * account being sprayed from many machines, and - just as important - it means a
 * stranger's failures from a shared address cannot lock the owner out of his own
 * account, because the address counter and the account counter are separate.
 */
export function adminAccountKey(req: Request): string {
  const email = typeof req.body?.email === 'string' ? req.body.email.toLowerCase() : '';
  return `admin-account:${email}`;
}

export function customerAccountKey(req: Request): string {
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.replace(/\D/g, '') : '';
  return `customer-account:${phone}`;
}

/** Order lookups: by address, and by the order number being asked about. */
export function orderLookupKey(req: Request): string {
  const number = String(req.params.orderNumber ?? req.body?.orderNumber ?? '').toUpperCase();
  return `order:${clientIp(req)}:${number}`;
}

/** Writes that create rows: cart, wish list, reviews, checkout. */
export function writeKey(scope: string) {
  return (req: Request): string => `write:${scope}:${clientIp(req)}`;
}
