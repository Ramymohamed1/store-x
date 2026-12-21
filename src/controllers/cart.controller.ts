import type { Request, Response } from 'express';
import { addToCart, loadCart, removeCartItem, updateQuantity } from '../services/cart.service.js';
import { MAX_QTY_PER_LINE } from '../config/constants.js';
import { addToCartSchema, updateQtySchema } from '../validators/cart.validator.js';
import { setFlash } from '../middleware/flash.js';
import { safeRedirectPath } from '../lib/async-handler.js';

export async function showCart(req: Request, res: Response): Promise<void> {
  const cart = await loadCart(req.sessionID);
  res.render('cart/index', {
    title: res.locals.t('cart.title'),
    cart,
  });
}

export async function addItem(req: Request, res: Response): Promise<void> {
  const parsed = addToCartSchema.safeParse(req.body);
  if (!parsed.success) {
    setFlash(req, {
      type: 'error',
      // `validation.qty` is the one message that carries a placeholder: without
      // the value the shopper was shown "يجب أن تكون الكمية بين 1 و{{max}}".
      text: res.locals.t(parsed.error.issues[0]?.message ?? 'validation.required', { max: MAX_QTY_PER_LINE }),
    });
    res.redirect(safeRedirectPath(req.body.redirect, '/cart'));
    return;
  }

  const result = await addToCart(req.sessionID, parsed.data.variantId, parsed.data.qty);
  if (!result.ok) {
    const messageKey = result.reason === 'out_of_stock' ? 'common.outOfStock' : 'product.notFound';
    setFlash(req, { type: 'error', text: res.locals.t(messageKey) });
    res.redirect(safeRedirectPath(req.body.redirect, '/cart'));
    return;
  }

  setFlash(req, { type: 'success', text: res.locals.t('flash.addedToCart') });
  res.redirect(safeRedirectPath(req.body.redirect, '/cart'));
}

export async function updateItem(req: Request, res: Response): Promise<void> {
  const itemId = Number(req.params.itemId);
  const parsed = updateQtySchema.safeParse(req.body);
  if (!Number.isFinite(itemId) || !parsed.success) {
    const key = parsed.success ? 'validation.required' : parsed.error.issues[0]!.message;
    setFlash(req, { type: 'error', text: res.locals.t(key, { max: MAX_QTY_PER_LINE }) });
    res.redirect('/cart');
    return;
  }

  const updated = await updateQuantity(req.sessionID, itemId, parsed.data.qty);
  setFlash(req, {
    type: updated ? 'success' : 'error',
    text: res.locals.t(updated ? 'flash.cartUpdated' : 'validation.required'),
  });
  res.redirect('/cart');
}

export async function removeItem(req: Request, res: Response): Promise<void> {
  const itemId = Number(req.params.itemId);
  if (Number.isFinite(itemId)) {
    await removeCartItem(req.sessionID, itemId);
  }
  setFlash(req, { type: 'success', text: res.locals.t('flash.removedFromCart') });
  res.redirect('/cart');
}
