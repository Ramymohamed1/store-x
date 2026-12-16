import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../lib/http-error.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// Server-to-server callbacks cannot carry a session token. They authenticate
// themselves with the provider's signature, checked in their own controller.
const CALLBACK_PATHS = new Set(['/payments/paymob/callback']);

function tokenMatches(submitted: string, expected: string): boolean {
  const a = Buffer.from(submitted);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Synchroniser-token CSRF, per session.
 *
 * csurf is deprecated, and the whole mechanism is twenty lines: put a random
 * token in the session, render it into every form, require it back on any state
 * change. SameSite=lax on the cookie is the second lock on the same door.
 */
export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
  if (!req.session.csrfToken) {
    req.session.csrfToken = randomBytes(32).toString('hex');
  }
  res.locals.csrfToken = req.session.csrfToken;

  if (SAFE_METHODS.has(req.method) || CALLBACK_PATHS.has(req.path)) {
    next();
    return;
  }

  const submitted = String((req.body as Record<string, unknown> | undefined)?._csrf ?? req.get('x-csrf-token') ?? '');
  if (!tokenMatches(submitted, req.session.csrfToken)) {
    next(new HttpError(403, 'CSRF token missing or invalid', 'csrf'));
    return;
  }
  next();
}
