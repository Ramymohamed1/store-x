import type { NextFunction, Request, Response } from 'express';
import { createTranslator } from '../lib/i18n.js';
import { resolveLang } from './locals.js';
import { setFlash } from './flash.js';

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (req.session.admin) {
    next();
    return;
  }
  const t = createTranslator(resolveLang(req));
  setFlash(req, { type: 'error', text: t('flash.loginRequired') });
  res.redirect('/admin/login');
}

export function redirectIfSignedIn(req: Request, res: Response, next: NextFunction): void {
  if (req.session.admin) {
    res.redirect('/admin');
    return;
  }
  next();
}
