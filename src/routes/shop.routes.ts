import { Router } from 'express';
import * as shop from '../controllers/shop.controller.js';
import * as cart from '../controllers/cart.controller.js';
import * as wishlist from '../controllers/wishlist.controller.js';
import * as review from '../controllers/review.controller.js';
import * as payment from '../controllers/payment.controller.js';
import * as checkout from '../controllers/checkout.controller.js';
import * as order from '../controllers/order.controller.js';
import { asyncHandler } from '../lib/async-handler.js';
import { isLang } from '../lib/i18n.js';

export const shopRouter = Router();

shopRouter.get('/', asyncHandler(shop.home));
shopRouter.get('/search', asyncHandler(shop.searchPage));
shopRouter.get('/shop', asyncHandler(shop.allProducts));
shopRouter.get('/c/:slug', asyncHandler(shop.categoryPage));
shopRouter.get('/p/:slug', asyncHandler(shop.productPage));
shopRouter.get('/shipping-quote', asyncHandler(shop.shippingQuote));

shopRouter.get('/cart', asyncHandler(cart.showCart));
shopRouter.post('/cart/items', asyncHandler(cart.addItem));
shopRouter.post('/cart/items/:itemId/qty', asyncHandler(cart.updateItem));
shopRouter.post('/cart/items/:itemId/remove', asyncHandler(cart.removeItem));

shopRouter.post('/reviews', asyncHandler(review.submitReview));

shopRouter.get('/wishlist', asyncHandler(wishlist.showWishlist));
shopRouter.post('/wishlist/items', asyncHandler(wishlist.toggleItem));
shopRouter.post('/wishlist/items/:productId/remove', asyncHandler(wishlist.removeItem));
shopRouter.post('/wishlist/items/:productId/move', asyncHandler(wishlist.moveToCart));

shopRouter.get('/checkout', asyncHandler(checkout.showCheckout));
shopRouter.post('/checkout', asyncHandler(checkout.submitCheckout));

shopRouter.get('/orders/:orderNumber', asyncHandler(order.showOrder));
shopRouter.get('/orders/:orderNumber/pay', asyncHandler(payment.startPayment));
shopRouter.get('/orders/:orderNumber/paid', asyncHandler(payment.paymentReturn));
shopRouter.post('/payments/paymob/callback', asyncHandler(payment.paymobCallback));

shopRouter.get('/track', order.trackForm);
shopRouter.post('/track', asyncHandler(order.trackSubmit));

shopRouter.get('/lang/:lang', (req, res) => {
  const { lang } = req.params;
  if (isLang(lang)) {
    req.session.lang = lang;
    res.cookie('lang', lang, { maxAge: 365 * 24 * 60 * 60 * 1000, sameSite: 'lax', httpOnly: true });
  }
  const back = req.get('referer');
  res.redirect(back && back.startsWith('/') ? back : '/');
});

shopRouter.get('/healthz', (_req, res) => {
  res.json({ ok: true });
});
