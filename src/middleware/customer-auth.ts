import type { NextFunction, Request, Response } from 'express';
import { createTranslator } from '../lib/i18n.js';
import { resolveLang } from './locals.js';
import { setFlash } from './flash.js';

/** Pages that need an account, and the reason the visitor is sent to sign in. */
export function requireCustomer(req: Request, res: Response, next: NextFunction): void {
  if (req.session.customer) {
    next();
    return;
  }
  const t = createTranslator(resolveLang(req));
  setFlash(req, { type: 'error', text: t('account.signInFirst') });
  res.redirect(`/account/login?redirect=${encodeURIComponent(req.originalUrl)}`);
}

export function redirectIfCustomerSignedIn(req: Request, res: Response, next: NextFunction): void {
  if (req.session.customer) {
    res.redirect('/account');
    return;
  }
  next();
}
