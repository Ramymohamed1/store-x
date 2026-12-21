import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../lib/http-error.js';
import { env, isProduction } from '../config/env.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// Server-to-server callbacks cannot carry a browser cookie. They authenticate
// themselves with the provider's signature, checked in their own controller.
const CALLBACK_PATHS = new Set(['/payments/paymob/callback']);

/**
 * The CSRF token's own cookie.
 *
 * It used to live in the session, which meant every anonymous request wrote a
 * session row: the token had to exist before a form could render, so the session
 * store took an INSERT for a first visit and an UPDATE for every request after it,
 * on a free-tier Postgres. `saveUninitialized: false` could not help, because
 * something really was being put in the session.
 *
 * The token now lives in a signed cookie of its own, so an anonymous read writes
 * nothing but a cookie on the client.
 */
const COOKIE_NAME = 'storex.csrf';
const TOKEN_PATTERN = /^[a-f0-9]{64}$/;

function signature(token: string): string {
  return createHmac('sha256', env.SESSION_SECRET).update(`csrf:${token}`).digest('hex');
}

function tokenMatches(submitted: string, expected: string): boolean {
  const a = Buffer.from(submitted);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** The token out of a `token.signature` cookie value, when the signature holds. */
function readToken(header: string | undefined): string | null {
  if (!header) return null;

  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name !== COOKIE_NAME) continue;
    const value = rest.join('=');
    const [token, mac] = value.split('.');
    if (!token || !mac || !TOKEN_PATTERN.test(token)) return null;
    if (!tokenMatches(mac, signature(token))) return null;
    return token;
  }

  return null;
}

/**
 * Double-submit CSRF, signed.
 *
 * The token is a random value in a cookie the page's own script cannot read
 * (httpOnly) and the server signs; a form carries the same value in a hidden
 * field; the request is accepted only when the two match and the signature holds.
 * SameSite=lax on the session cookie is the second lock on the same door, and a
 * cross-site page can neither read the cookie nor forge the signature.
 */
export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
  let token = readToken(req.headers.cookie);

  if (!token) {
    token = randomBytes(32).toString('hex');
    res.cookie(COOKIE_NAME, `${token}.${signature(token)}`, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProduction,
      path: '/',
      maxAge: 1000 * 60 * 60 * 24 * 14,
    });
  }

  res.locals.csrfToken = token;

  if (SAFE_METHODS.has(req.method) || CALLBACK_PATHS.has(req.path)) {
    next();
    return;
  }

  const submitted = String((req.body as Record<string, unknown> | undefined)?._csrf ?? req.get('x-csrf-token') ?? '');
  if (!tokenMatches(submitted, token)) {
    next(new HttpError(403, 'CSRF token missing or invalid', 'csrf'));
    return;
  }
  next();
}
