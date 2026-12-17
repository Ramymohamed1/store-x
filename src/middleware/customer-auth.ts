import type { NextFunction, Request, Response } from 'express';
import { createTranslator } from '../lib/i18n.js';
import { resolveLang } from './locals.js';
import { setFlash } from './flash.js';
import { customerSessionEpoch } from '../models/customer.model.js';
import { logger } from '../lib/logger.js';

/**
 * Pages that need an account, and the reason the visitor is sent to sign in.
 *
 * A session also has to still be the account's current one: a password change
 * moves the account's epoch, and a session carrying the old number is signed out
 * here rather than being trusted until it expires. That is what makes "change
 * your password" also mean "and end the sessions someone else had".
 */
export async function requireCustomer(req: Request, res: Response, next: NextFunction): Promise<void> {
  const signedIn = req.session.customer;
  if (signedIn) {
    let epoch: number | null;
    try {
      epoch = await customerSessionEpoch(signedIn.id);
    } catch (error) {
      // A database that cannot answer is not evidence of a stolen session; the
      // page renders and the next request asks again.
      logger.warn('could not read the account session epoch', error);
      next();
      return;
    }
    if (epoch !== null && epoch === (signedIn.epoch ?? 0)) {
      next();
      return;
    }
    // Gone, or changed password since: this session is no longer this account's.
    req.session.destroy(() => {
      res.redirect('/account/login');
    });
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
