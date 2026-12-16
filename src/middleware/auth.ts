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

/**
 * Role check for the routes that change the shop rather than read it.
 *
 * This runs on the server for every request, before the controller, so hiding a
 * button in a template is never what protects an action. A signed-in staff
 * account that reaches an admin-only route gets 403, not a redirect: it is
 * authenticated, it is simply not allowed.
 */
export function requireRole(...roles: Array<'admin' | 'staff'>) {
  return function roleGuard(req: Request, res: Response, next: NextFunction): void {
    const admin = req.session.admin;
    if (!admin) {
      const t = createTranslator(resolveLang(req));
      setFlash(req, { type: 'error', text: t('flash.loginRequired') });
      res.redirect('/admin/login');
      return;
    }
    if (!roles.includes(admin.role)) {
      res.status(403).render('errors/403', {
        title: res.locals.t('errors.forbidden'),
        message: res.locals.t('errors.forbiddenBody'),
      });
      return;
    }
    next();
  };
}

export function redirectIfSignedIn(req: Request, res: Response, next: NextFunction): void {
  if (req.session.admin) {
    res.redirect('/admin');
    return;
  }
  next();
}
