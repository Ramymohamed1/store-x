import { Router } from 'express';
import * as shop from '../controllers/shop.controller.js';
import * as cart from '../controllers/cart.controller.js';
import * as wishlist from '../controllers/wishlist.controller.js';
import * as review from '../controllers/review.controller.js';
import * as payment from '../controllers/payment.controller.js';
import * as checkout from '../controllers/checkout.controller.js';
import * as order from '../controllers/order.controller.js';
import * as account from '../controllers/account.controller.js';
import { asyncHandler } from '../lib/async-handler.js';
import { isLang } from '../lib/i18n.js';
import { safeRedirectPath } from '../lib/async-handler.js';
import { clientIp } from '../middleware/rate-limit.js';
import { env } from '../config/env.js';
import {
  customerAccountKey,
  customerLoginKey,
  orderLookupKey,
  rateLimit,
  rateLimitGuard,
  writeKey,
} from '../middleware/rate-limit.js';
import { requireCustomer, redirectIfCustomerSignedIn } from '../middleware/customer-auth.js';
import { readCookie } from '../middleware/locals.js';

export const shopRouter = Router();

const accountLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, key: customerLoginKey });
// The same attempts counted on the phone number alone, from any address: one
// shopper cannot be locked out by a stranger sharing their address.
const accountWideLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, key: customerAccountKey });

// Order numbers are guessable in shape, so every route that takes one is counted
// by address and by number. These answer 429 themselves.
const orderLookupLimiter = rateLimitGuard({ windowMs: 10 * 60 * 1000, max: 20, key: orderLookupKey });
const trackLimiter = rateLimitGuard({ windowMs: 10 * 60 * 1000, max: 10, key: writeKey('track') });
const writeLimiter = rateLimitGuard({ windowMs: 10 * 60 * 1000, max: 60, key: writeKey('cart') });
const reviewLimiter = rateLimitGuard({ windowMs: 60 * 60 * 1000, max: 10, key: writeKey('review') });
const checkoutLimiter = rateLimitGuard({ windowMs: 10 * 60 * 1000, max: 12, key: writeKey('checkout') });

shopRouter.get('/', asyncHandler(shop.home));
shopRouter.get('/search', asyncHandler(shop.searchPage));
shopRouter.get('/shop', asyncHandler(shop.allProducts));
shopRouter.get('/c/:slug', asyncHandler(shop.categoryPage));
shopRouter.get('/p/:slug', asyncHandler(shop.productPage));
shopRouter.get('/shipping-quote', asyncHandler(shop.shippingQuote));

shopRouter.get('/cart', asyncHandler(cart.showCart));
shopRouter.post('/cart/items', writeLimiter, asyncHandler(cart.addItem));
shopRouter.post('/cart/items/:itemId/qty', writeLimiter, asyncHandler(cart.updateItem));
shopRouter.post('/cart/items/:itemId/remove', writeLimiter, asyncHandler(cart.removeItem));

shopRouter.post('/reviews', reviewLimiter, asyncHandler(review.submitReview));

// Ten attempts per IP and phone number per quarter of an hour: enough for a typo,
// useless for guessing. Signup is counted too, so the form cannot be used to probe
// which numbers already have an account.

shopRouter.get('/account', requireCustomer, asyncHandler(account.dashboard));
shopRouter.get('/account/signup', redirectIfCustomerSignedIn, account.signupForm);
shopRouter.post('/account/signup', accountLimiter, asyncHandler(account.signup));
shopRouter.get('/account/login', redirectIfCustomerSignedIn, account.loginForm);
shopRouter.post('/account/login', accountLimiter, accountWideLimiter, asyncHandler(account.login));
shopRouter.post('/account/logout', account.logout);
shopRouter.post('/account/email', requireCustomer, asyncHandler(account.saveEmail));

// A forgotten password: ask for a link, then spend it. Both are rate limited on
// the same key as sign-in, because both are a way to guess at an account.
shopRouter.get('/account/forgot', account.forgotForm);
shopRouter.post('/account/forgot', accountLimiter, accountWideLimiter, asyncHandler(account.requestReset));
shopRouter.get('/account/reset/:token', account.resetForm);
shopRouter.post('/account/reset/:token', accountLimiter, asyncHandler(account.resetPasswordAction));

shopRouter.get('/wishlist', asyncHandler(wishlist.showWishlist));
shopRouter.post('/wishlist/items', writeLimiter, asyncHandler(wishlist.toggleItem));
shopRouter.post('/wishlist/items/:productId/remove', writeLimiter, asyncHandler(wishlist.removeItem));
shopRouter.post('/wishlist/items/:productId/move', writeLimiter, asyncHandler(wishlist.moveToCart));

shopRouter.get('/checkout', asyncHandler(checkout.showCheckout));
// A coupon code is short and worth guessing at, so both the attempt to apply one
// and the attempt to remove one are counted per address.
const couponLimiter = rateLimitGuard({ windowMs: 10 * 60 * 1000, max: 12, key: writeKey('coupon') });
shopRouter.post('/checkout/coupon', couponLimiter, asyncHandler(checkout.applyCoupon));
shopRouter.post('/checkout/coupon/remove', couponLimiter, asyncHandler(checkout.removeCoupon));
shopRouter.post('/checkout', checkoutLimiter, asyncHandler(checkout.submitCheckout));

shopRouter.get('/orders/:orderNumber', orderLookupLimiter, asyncHandler(order.showOrder));
// The phone comes in a body, so it stays out of the URL, the access log and the
// browser history. The GET above serves an order the session already knows.
shopRouter.post('/orders/:orderNumber', orderLookupLimiter, asyncHandler(order.claimOrder));
shopRouter.get('/orders/:orderNumber/pay', orderLookupLimiter, asyncHandler(payment.startPayment));
shopRouter.get('/orders/:orderNumber/paid', orderLookupLimiter, asyncHandler(payment.paymentReturn));
shopRouter.post('/payments/paymob/callback', asyncHandler(payment.paymobCallback));

shopRouter.get('/track', order.trackForm);
shopRouter.post('/track', trackLimiter, asyncHandler(order.trackSubmit));

shopRouter.get('/lang/:lang', (req, res) => {
  const { lang } = req.params;
  if (isLang(lang)) {
    req.session.lang = lang;
    res.cookie('lang', lang, { maxAge: 365 * 24 * 60 * 60 * 1000, sameSite: 'lax', httpOnly: true });
  }
  // safeRedirectPath refuses //host as well as absolute URLs, so this cannot be
  // used to bounce a visitor to another site.
  // Back to the page they were reading. A referrer arrives as a full URL, which
  // safeRedirectPath refuses on purpose, so its path is taken first; when there is
  // no referrer at all, the last page this session looked at; and only then home.
  const refererPath = (() => {
    try {
      const url = new URL(String(req.get('referer') ?? ''));
      return `${url.pathname}${url.search}`;
    } catch {
      return '';
    }
  })();
  // The page they were reading lives in a cookie now, because an anonymous visit
  // writes no session row to keep it in.
  const back = safeRedirectPath(refererPath, '') || safeRedirectPath(readCookie(req, 'storex.lastpath'), '/');
  res.redirect(back);
});

/**
 * The light/dark switch. A plain link, not a script: the choice is a cookie, the
 * server writes the theme into the page, and a shopper whose browser blocks the
 * shop's JavaScript still gets a switch that works and remembers.
 */
shopRouter.get('/theme/:theme', (req, res) => {
  const theme = req.params.theme === 'light' ? 'light' : 'market';
  res.cookie('theme', theme, { maxAge: 365 * 24 * 60 * 60 * 1000, sameSite: 'lax', httpOnly: true });
  // Only a path on this site: safeRedirectPath refuses //host and absolute URLs,
  // so the switch cannot be used to bounce a visitor somewhere else.
  const next = safeRedirectPath(typeof req.query.next === 'string' ? req.query.next : '', '/');
  res.redirect(next);
});

shopRouter.get('/healthz', (_req, res) => {
  res.json({ ok: true });
});

/**
 * What the rate limiter decided this request's address is.
 *
 * Off unless RATE_LIMIT_DEBUG=1, because it exists for one question that cannot be
 * answered from outside: on the live deployment, behind its edge, which address does
 * a login attempt get counted against? A ceiling that works on the machine and not
 * on the site is a ceiling nobody can see, so there is a way to look. With the flag
 * off the route does not exist at all.
 */
shopRouter.get('/__rate-limit-key', (req, res) => {
  if (!env.RATE_LIMIT_DEBUG) {
    res.status(404).render('errors/404', { title: res.locals.t('errors.404Title') });
    return;
  }
  res.json({
    key: clientIp(req),
    cfConnectingIp: req.get('cf-connecting-ip') ?? null,
    forwardedFor: req.get('x-forwarded-for') ?? null,
    socket: req.socket.remoteAddress ?? null,
    expressIp: req.ip ?? null,
    trustProxy: req.app.get('trust proxy') ?? null,
  });
});
