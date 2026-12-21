import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../lib/http-error.js';
import { logger } from '../lib/logger.js';
import { env, isProduction } from '../config/env.js';
import { createTranslator, dirOf } from '../lib/i18n.js';
import { formatEGP, formatEGPCompact } from '../lib/money.js';
import { FREE_SHIPPING_THRESHOLD_PIASTRES } from '../config/constants.js';
import { asset } from '../lib/assets.js';
import { resolveLang } from './locals.js';

/**
 * A failure that happens before attachLocals has run (a CSRF rejection, for
 * example) still has to render a real page, so the same view locals are filled in
 * with safe defaults here.
 */
function ensureViewLocals(req: Request, res: Response): void {
  if (typeof res.locals.t === 'function') return;
  const lang = resolveLang(req);
  const t = createTranslator(lang);
  res.locals.lang = lang;
  res.locals.dir = dirOf(lang);
  res.locals.t = t;
  res.locals.cartCount = 0;
  res.locals.flash = [];
  res.locals.searchQuery = '';
  res.locals.otherLang = lang === 'ar' ? 'en' : 'ar';
  res.locals.currentPath = req.path;
  res.locals.adminUser = null;
  res.locals.csrfToken = '';
  res.locals.formatMoney = (piastres: number) => formatEGP(piastres, lang);
  res.locals.formatMoneyShort = (piastres: number) => formatEGPCompact(piastres, lang);
  res.locals.formatDate = (value: Date | string) => new Date(value).toISOString().slice(0, 10);
  res.locals.freeShippingThreshold = formatEGPCompact(FREE_SHIPPING_THRESHOLD_PIASTRES, lang);
  // head.ejs reads all of these, so a failure raised before attachLocals (a CSRF
  // rejection, an oversized body) still renders the shop's own error page instead
  // of Express's bare text.
  res.locals.asset = asset;
  res.locals.theme = 'market';
  res.locals.otherTheme = 'light';
  // head.ejs writes the catalogue's profile into <html data-store="...">, so an
  // error page rendered before attachLocals threw "storeProfile is not defined"
  // and answered a refused form with a stack trace instead of the shop's own
  // page. Every local head.ejs reads has to be here, not only the ones the
  // templates happened to need last time.
  res.locals.storeProfile = env.STORE_PROFILE;
  res.locals.wishlistCount = 0;
  res.locals.wishlistIds = [];
  res.locals.customer = null;
  res.locals.cutImages = new Set<string>();
  // head.ejs renders the shop's shelves in its navigation, so an error page needs
  // the list too: an empty one is honest, a missing one throws while rendering
  // the very page that was meant to explain the failure.
  res.locals.navCategories = [];
  // An error page never shows a cut-out: there is no product to show.
  res.locals.cutOut = () => null;
  res.locals.currentUrl = req.originalUrl;
  res.locals.nameOf = (row: { nameAr: string; nameEn: string }) => (lang === 'ar' ? row.nameAr : row.nameEn);
}

export function errorHandler(error: unknown, req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(error);
    return;
  }

  const status = error instanceof HttpError ? error.status : 500;
  const code = error instanceof HttpError ? error.code : 'internal_error';

  if (status >= 500) {
    logger.error(`${req.method} ${req.originalUrl} failed`, error);
  }

  ensureViewLocals(req, res);

  const t = res.locals.t as ((key: string) => string) | undefined;
  const translate = t ?? ((key: string) => key);

  if (status === 403) {
    res.status(403).render('errors/403', { title: translate('errors.403Title') });
    return;
  }

  // An upload over the limit is a refusal with a status of its own, not a crash:
  // multer reports it as an error with a code, not as an HttpError.
  if ((error as { code?: string } | null)?.code === 'LIMIT_FILE_SIZE') {
    res.status(413).render('errors/413', { title: translate('errors.tooLargeTitle') });
    return;
  }

  if (status === 404) {
    res.status(404).render('errors/404', { title: translate('errors.404Title') });
    return;
  }

  res.status(status >= 400 ? status : 500).render('errors/500', {
    title: translate('errors.500Title'),
    code,
    // The stack is for the developer looking at the page locally, never for production.
    detail: isProduction ? null : error instanceof Error ? error.message : String(error),
  });
}
