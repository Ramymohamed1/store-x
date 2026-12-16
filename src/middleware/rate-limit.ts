import type { NextFunction, Request, Response } from 'express';

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * In-memory attempt counter for the admin login. Single process, so a Map is
 * enough here; behind more than one instance this would move to Postgres or Redis.
 */
export function rateLimit(options: { windowMs: number; max: number; key: (req: Request) => string }) {
  const buckets = new Map<string, Bucket>();

  return function limiter(req: Request, res: Response, next: NextFunction): void {
    const now = Date.now();
    const key = options.key(req);
    const bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    bucket.count += 1;
    if (bucket.count > options.max) {
      res.locals.rateLimited = true;
      next();
      return;
    }
    next();
  };
}

export function loginKey(req: Request): string {
  const email = typeof req.body?.email === 'string' ? req.body.email.toLowerCase() : '';
  return `${req.ip ?? 'unknown'}:${email}`;
}
