import type { Request, Response } from 'express';
import {
  firstAvailableVariantId,
  listWishlist,
  removeFromWishlist,
  toggleWishlist,
  wishlistOwner,
  type WishlistOwner,
} from '../models/wishlist.model.js';
import { addToCart } from '../services/cart.service.js';
import { setFlash } from '../middleware/flash.js';
import { safeRedirectPath } from '../lib/async-handler.js';

/**
 * The account owns the list when there is one, the browser session otherwise. The
 * session id is still passed with a signed-in shopper because the rows they saved
 * before signing in are merged under it.
 */
function ownerOf(req: Request): WishlistOwner {
  return wishlistOwner(req.sessionID, req.session.customer?.id ?? null);
}

export async function showWishlist(req: Request, res: Response): Promise<void> {
  const entries = await listWishlist(ownerOf(req));
  res.render('wishlist/index', {
    title: res.locals.t('wishlist.title'),
    entries,
  });
}

export async function toggleItem(req: Request, res: Response): Promise<void> {
  const productId = Number(req.body.productId);
  const redirect = safeRedirectPath(req.body.redirect, '/wishlist');

  if (!Number.isFinite(productId)) {
    setFlash(req, { type: 'error', text: res.locals.t('validation.required') });
    res.redirect(redirect);
    return;
  }

  const state = await toggleWishlist(ownerOf(req), productId);
  if (state === 'unknown-product') {
    setFlash(req, { type: 'error', text: res.locals.t('product.notFound') });
  } else {
    setFlash(req, {
      type: 'success',
      text: res.locals.t(state === 'added' ? 'flash.wishlistAdded' : 'flash.wishlistRemoved'),
    });
  }
  res.redirect(redirect);
}

export async function removeItem(req: Request, res: Response): Promise<void> {
  const productId = Number(req.params.productId);
  if (Number.isFinite(productId)) {
    const removed = await removeFromWishlist(ownerOf(req), productId);
    setFlash(req, {
      type: removed ? 'success' : 'error',
      text: res.locals.t(removed ? 'flash.wishlistRemoved' : 'validation.required'),
    });
  }
  res.redirect('/wishlist');
}

/** Move a saved product into the cart and take it off the list. */
export async function moveToCart(req: Request, res: Response): Promise<void> {
  const productId = Number(req.params.productId);
  if (!Number.isFinite(productId)) {
    res.redirect('/wishlist');
    return;
  }

  const variantId = await firstAvailableVariantId(productId);
  if (variantId === null) {
    setFlash(req, { type: 'error', text: res.locals.t('common.outOfStock') });
    res.redirect('/wishlist');
    return;
  }

  const result = await addToCart(req.sessionID, variantId, 1);
  if (!result.ok) {
    setFlash(req, { type: 'error', text: res.locals.t('common.outOfStock') });
    res.redirect('/wishlist');
    return;
  }

  await removeFromWishlist(ownerOf(req), productId);
  setFlash(req, { type: 'success', text: res.locals.t('flash.movedToCart') });
  res.redirect('/cart');
}
