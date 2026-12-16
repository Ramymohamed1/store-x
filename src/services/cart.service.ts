import { MAX_QTY_PER_LINE } from '../config/constants.js';
import {
  clearCart,
  countItems,
  getOrCreateCart,
  listCartItems,
  removeItem,
  setItemQty,
  type CartItem,
} from '../models/cart.model.js';
import { findVariantForCart } from '../models/product.model.js';
import { computeTotals, type Totals } from './pricing.service.js';

export interface CartView {
  cartId: number;
  items: CartItem[];
  itemCount: number;
  totals: Totals;
}

export async function loadCart(sessionId: string, shippingPiastres = 0): Promise<CartView> {
  const cartId = await getOrCreateCart(sessionId);
  const items = await listCartItems(cartId);
  const totals = computeTotals(
    items.map((item) => ({ unitPricePiastres: item.unitPricePiastres, qty: item.qty })),
    shippingPiastres,
  );
  return {
    cartId,
    items,
    itemCount: items.reduce((sum, item) => sum + item.qty, 0),
    totals,
  };
}

export type AddResult =
  | { ok: true; qty: number; capped: boolean }
  | { ok: false; reason: 'not_found' | 'unavailable' | 'out_of_stock' };

/**
 * Adds to the cart, or raises the quantity of a line that already exists.
 * The cap is the smaller of the shelf and MAX_QTY_PER_LINE, so a customer who
 * types 999 gets the real number instead of a failed order later.
 */
export async function addToCart(sessionId: string, variantId: number, qty: number): Promise<AddResult> {
  const found = await findVariantForCart(variantId);
  if (!found) return { ok: false, reason: 'not_found' };
  if (!found.variant.isActive || !found.product.isActive) return { ok: false, reason: 'unavailable' };
  if (found.variant.stockQty <= 0) return { ok: false, reason: 'out_of_stock' };

  const cartId = await getOrCreateCart(sessionId);
  const existing = (await listCartItems(cartId)).find((item) => item.variantId === variantId);
  const ceiling = Math.min(found.variant.stockQty, MAX_QTY_PER_LINE);
  const desired = (existing?.qty ?? 0) + Math.max(1, Math.trunc(qty) || 1);
  const finalQty = Math.min(desired, ceiling);

  await setItemQty(cartId, variantId, finalQty);
  return { ok: true, qty: finalQty, capped: finalQty < desired };
}

export async function updateQuantity(sessionId: string, itemId: number, qty: number): Promise<boolean> {
  const cartId = await getOrCreateCart(sessionId);
  const items = await listCartItems(cartId);
  const item = items.find((entry) => entry.id === itemId);
  if (!item) return false;

  if (qty <= 0) {
    await removeItem(cartId, itemId);
    return true;
  }

  const ceiling = Math.min(item.stockQty, MAX_QTY_PER_LINE);
  await setItemQty(cartId, item.variantId, Math.min(qty, ceiling));
  return true;
}

export async function removeCartItem(sessionId: string, itemId: number): Promise<boolean> {
  const cartId = await getOrCreateCart(sessionId);
  return removeItem(cartId, itemId);
}

export async function cartItemCount(sessionId: string): Promise<number> {
  const cartId = await getOrCreateCart(sessionId);
  return countItems(cartId);
}

export async function emptyCart(sessionId: string): Promise<void> {
  const cartId = await getOrCreateCart(sessionId);
  await clearCart(cartId);
}
