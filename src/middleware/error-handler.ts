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

/**
 * The status an error carries, whoever raised it.
 *
 * A failure from a dependency is not an HttpError: the body parser answers a body
 * over the limit with a PayloadTooLargeError that carries its own 413 and a type of
 * "entity.too.large", and the shop used to answer it with a 500 stack page because
 * only our own errors were read. Reading the status the error already carries is the
 * difference between "this shop is broken" and "that form was too big".
 */
function statusOf(error: unknown): number {
  if (error instanceof HttpError) return error.status;
  const candidate = error as { status?: unknown; statusCode?: unknown } | null;
  const carried = typeof candidate?.status === 'number' ? candidate.status : candidate?.statusCode;
  return typeof carried === 'number' && carried >= 400 && carried <= 599 ? carried : 500;
}

/** A body over the limit, from either parser: the form parser or the upload parser. */
function isBodyTooLarge(error: unknown): boolean {
  const candidate = error as { type?: string; code?: string } | null;
  return candidate?.type === 'entity.too.large' || candidate?.code === 'LIMIT_FILE_SIZE';
}

export function errorHandler(error: unknown, req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(error);
    return;
  }

  const status = isBodyTooLarge(error) ? 413 : statusOf(error);
  const code = error instanceof HttpError ? error.code : 'internal_error';

  if (status >= 500) {
    logger.error(`${req.method} ${req.originalUrl} failed`, error);
  }

  // Everything below renders a page, and a page needs the view locals. Building them
  // can itself fail - a body parser rejects before the session exists, so there is no
  // session to read a language from - and a failure in here used to become Express's
  // own 500 with the right status thrown away. The fallback keeps the status and says
  // what happened in plain text.
  try {
    ensureViewLocals(req, res);

    const t = res.locals.t as ((key: string) => string) | undefined;
    const translate = t ?? ((key: string) => key);

    if (status === 403) {
      res.status(403).render('errors/403', { title: translate('errors.403Title') });
      return;
    }

    if (status === 413) {
      res.status(413).render('errors/413', { title: translate('errors.tooLargeTitle') });
      return;
    }

    if (status === 404) {
      res.status(404).render('errors/404', { title: translate('errors.404Title') });
      return;
    }

    res.status(status).render('errors/500', {
      title: translate('errors.500Title'),
      code,
      // The stack is for the developer looking at the page locally, never for production.
      detail: isProduction ? null : error instanceof Error ? error.message : String(error),
    });
  } catch (renderFailure) {
    logger.error('could not render the error page', renderFailure);
    res
      .status(status)
      .type('text/plain; charset=utf-8')
      .send(status === 413 ? '413 That form was too large.' : `${status} The shop could not finish that request.`);
  }
}
