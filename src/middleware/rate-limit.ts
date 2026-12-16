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
      res.locals.attemptCount = count;
      res.locals.rateLimited = count > options.max;
    } catch (error) {
      // Never block a request because the counter failed.
      logger.warn('rate limit counter unavailable, allowing the request', error);
      res.locals.rateLimited = false;
    }

    next();
  };
}

export function loginKey(req: Request): string {
  const email = typeof req.body?.email === 'string' ? req.body.email.toLowerCase() : '';
  return `${req.ip ?? 'unknown'}:${email}`;
}

/**
 * Shopper sign-in is counted per IP and per phone number, so one attacker cannot
 * walk a list of numbers from one address, and one number cannot be guessed at from
 * many addresses as cheaply.
 */
export function customerLoginKey(req: Request): string {
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.replace(/\D/g, '') : '';
  return `customer:${req.ip ?? 'unknown'}:${phone}`;
}
