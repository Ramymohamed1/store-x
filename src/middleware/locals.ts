import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { NextFunction, Request, Response } from 'express';
import { createTranslator, dirOf, isLang, type Lang } from '../lib/i18n.js';
import { formatEGP, formatEGPCompact } from '../lib/money.js';
import { asset } from '../lib/assets.js';
import { cutOutFor, cutOutSetFor, imageSourcesFor } from '../lib/image-sources.js';
import { env, isProduction } from '../config/env.js';
import { countItemsForSession } from '../models/cart.model.js';
import { listCategories, type Category } from '../models/category.model.js';
import { cache, catalogKey } from '../lib/cache.js';
import { wishlistOwner, wishlistProductIds } from '../models/wishlist.model.js';
import { logger } from '../lib/logger.js';
import { FREE_SHIPPING_THRESHOLD_PIASTRES } from '../config/constants.js';

/**
 * The products that have a cut-out: the photograph with its studio background
 * removed, which is what the design floats on the wall. Read once at boot; a
 * product without one keeps its photograph.
 */
const cutFiles = (() => {
  try {
    const dir = fileURLToPath(new URL('../../public/img/cut/', import.meta.url));
    return new Set(readdirSync(dir));
  } catch (error) {
    logger.warn('cut-out images not found', error);
    return new Set<string>();
  }
})();

/**
 * The slugs that have a cut-out, from whichever file of the set is present.
 *
 * The set is a PNG plus two widths in WebP and AVIF, and the slug is read from any
 * of them rather than only the PNG. That matters at deploy time: a release that
 * shipped the twins and dropped the PNG would otherwise leave this set empty and
 * every card would quietly fall back to the photograph, which is a visual change
 * nobody would connect to an asset step.
 */
const cutSlugs = (() => {
  const slugs = new Set<string>();
  for (const file of cutFiles) {
    const match = /^(.+?)(?:-(?:1200|640))?\.(?:png|webp|avif)$/.exec(file);
    if (match) slugs.add(match[1]!);
  }
  return slugs;
})();

const dateFormatters: Record<Lang, Intl.DateTimeFormat> = {
  // latn digits on purpose: prices and dates should read the same way across the
  // whole page, and mixed digit systems look like a bug.
  ar: new Intl.DateTimeFormat('ar-EG-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' }),
  en: new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' }),
};

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key !== name) continue;
    try {
      return decodeURIComponent(rest.join('='));
    } catch {
      // A cookie the browser mangled is not a reason to fail the page: the
      // defaults below decide what happens instead.
      return undefined;
    }
  }
  return undefined;
}

/**
 * Language lives in the session for the current visit and in a cookie so it
 * outlives a logout or a new session. Session first, then cookie, then Arabic.
 */
export function resolveLang(req: Request): Lang {
  // A request refused before the session layer exists - an oversized body, a CSRF
  // rejection - has no session yet, and reading through it used to throw inside the
  // error handler that was meant to render the refusal.
  if (isLang(req.session?.lang)) return req.session.lang;
  const fromCookie = readCookie(req, 'lang');
  return isLang(fromCookie) ? fromCookie : 'ar';
}

/**
 * Everything every view needs: language, direction, translator, money formatting,
 * the cart badge. Mounted once, after the session.
 */
export async function attachLocals(req: Request, res: Response, next: NextFunction): Promise<void> {
  const lang = resolveLang(req);
  const t = createTranslator(lang);

  res.locals.lang = lang;
  res.locals.dir = dirOf(lang);
  res.locals.t = t;
  res.locals.currentPath = req.path;
  res.locals.searchQuery = typeof req.query.q === 'string' ? req.query.q : '';
  res.locals.asset = asset;
  res.locals.formatMoney = (piastres: number) => formatEGP(piastres, lang);
  res.locals.formatMoneyShort = (piastres: number) => formatEGPCompact(piastres, lang);
  // One place that decides which language a row's text comes from, so no
  // template repeats the choice and a new field is added once.
  res.locals.nameOf = (row: { nameAr: string; nameEn: string }) => (lang === 'ar' ? row.nameAr : row.nameEn);
  res.locals.shortOf = (row: { shortAr: string; shortEn: string }) => (lang === 'ar' ? row.shortAr : row.shortEn);
  res.locals.longOf = (row: { descriptionAr: string | null; descriptionEn: string | null }) =>
    (lang === 'ar' ? row.descriptionAr : row.descriptionEn) ?? '';
  res.locals.labelOf = (row: { labelAr: string; labelEn: string }) => (lang === 'ar' ? row.labelAr : row.labelEn);
  /* A cart row carries the names it needs, so the views stop asking which
     language they are in for every line. */
  res.locals.itemNameOf = (row: { productNameAr: string; productNameEn: string }) =>
    lang === 'ar' ? row.productNameAr : row.productNameEn;
  res.locals.itemVariantOf = (row: { variantLabelAr: string; variantLabelEn: string }) =>
    lang === 'ar' ? row.variantLabelAr : row.variantLabelEn;
  res.locals.categoryNameOf = (row: { categoryNameAr: string; categoryNameEn: string }) =>
    lang === 'ar' ? row.categoryNameAr : row.categoryNameEn;
  /* A photograph is stored once and served in two formats and two sizes; where
     those files live is derived here so no template repeats the naming. */
  res.locals.imageSources = imageSourcesFor;
  /* The identity screen writes the shop's name with its last word in the accent
     colour. Where that word starts is a fact about the name, not about the
     markup, so it is split here and the template only places the two parts. */
  res.locals.brandMark = () => {
    const name = t('brand.name');
    const lastSpace = name.lastIndexOf(' ');
    return lastSpace === -1
      ? { lead: name, tail: '' }
      : { lead: name.slice(0, lastSpace + 1), tail: name.slice(lastSpace + 1) };
  };
  res.locals.formatDate = (date: Date | string) => dateFormatters[lang].format(new Date(date));
  /* Two notes are written by the system, in English, the moment an order is
     placed. The receipt is the shopper's document, so those two are said in
     their language; a note somebody typed is shown exactly as typed. */
  res.locals.orderNoteOf = (note: string): string => {
    const systemNotes: Record<string, string> = {
      'Order placed, cash on delivery': 'order.noteCod',
      'Order placed, waiting on transfer check': 'order.noteInstapay',
    };
    const key = systemNotes[note];
    return key ? t(key) : note;
  };
  res.locals.cutImages = cutSlugs;
  // One place that decides whether a product still shows the picture it shipped
  // with, so the grid, the hero and the product page cannot disagree.
  res.locals.cutOut = (product: { slug: string; imagePath: string }) => cutOutFor(product.slug, product.imagePath, cutSlugs);
  // The same picture as a <picture>: two widths, WebP and AVIF, PNG as the fallback.
  res.locals.cutOutSet = (product: { slug: string; imagePath: string }) =>
    cutOutSetFor(product.slug, product.imagePath, cutSlugs, cutFiles);
  res.locals.freeShippingThreshold = formatEGPCompact(FREE_SHIPPING_THRESHOLD_PIASTRES, lang);
  res.locals.adminUser = req.session.admin ?? null;
  res.locals.customer = req.session.customer ?? null;
  res.locals.otherLang = lang === 'ar' ? 'en' : 'ar';
  res.locals.currentUrl = req.originalUrl;

  // Themes are a cookie so the choice survives a new session and a language
  // switch. Two are offered: the shop's own dark one (market) and the light one
  // (light). Anything else in the cookie falls back to the shop's default, so a
  // stale value cannot leave a page unstyled.
  res.locals.storeProfile = env.STORE_PROFILE;
  const themeCookie = readCookie(req, 'theme');
  // The cookie is the shopper's own choice; without one the shop opens on the
  // palette the operator set for it, so a garment demo can open on paper.
  res.locals.theme = themeCookie === 'light' ? 'light' : themeCookie === 'market' ? 'market' : env.DEFAULT_THEME;
  // What the switch in the bar offers: always the other one.
  res.locals.otherTheme = res.locals.theme === 'light' ? 'market' : 'light';

  try {
    res.locals.wishlistIds = await wishlistProductIds(
      wishlistOwner(req.sessionID, req.session.customer?.id ?? null),
    );
    res.locals.wishlistCount = res.locals.wishlistIds.length;
  } catch (error) {
    logger.warn('could not read the wish list', error);
    res.locals.wishlistIds = [];
    res.locals.wishlistCount = 0;
  }

  // The shop's own shelves, in the order the back office set. They are cached
  // with the rest of the catalogue, so every page does not pay for the query and
  // a category written in the admin shows up without a deploy.
  res.locals.navCategories = [] as Category[];
  if (!req.path.startsWith('/admin')) {
    try {
      const key = await catalogKey('nav:categories');
      const hit = await cache.get<Category[]>(key);
      if (hit) {
        res.locals.navCategories = hit;
      } else {
        const categories = await listCategories();
        res.locals.navCategories = categories;
        await cache.set(key, categories, 300);
      }
    } catch (error) {
      // A missing nav is a page that still works; the shop keeps selling.
      logger.warn('could not read the category list', error);
    }
  }

  // Where this browser was, for the language switch: a referrer is not always
  // sent, and "/" is a poor guess when the reader was three pages in.
  //
  // It goes in a cookie rather than the session. The session is written only when
  // there is a reason to, and a reader who is browsing has none - putting this in
  // it made every page view an UPDATE on the session store.
  if (req.method === 'GET' && !req.path.startsWith('/lang/') && !req.path.startsWith('/admin')) {
    res.cookie('storex.lastpath', req.originalUrl, {
      maxAge: 1000 * 60 * 60 * 24,
      sameSite: 'lax',
      httpOnly: true,
      secure: isProduction,
      path: '/',
    });
  }

  try {
    res.locals.cartCount = await countItemsForSession(req.sessionID);
  } catch (error) {
    // A cart badge is not worth failing a page render over.
    logger.warn('could not read cart count', error);
    res.locals.cartCount = 0;
  }

  next();
}
