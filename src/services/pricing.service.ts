import { FREE_SHIPPING_THRESHOLD_PIASTRES } from '../config/constants.js';

export interface PricingLine {
  unitPricePiastres: number;
  qty: number;
}

export interface Totals {
  subtotalPiastres: number;
  discountPiastres: number;
  shippingPiastres: number;
  totalPiastres: number;
  freeShipping: boolean;
  /** How much more the customer needs to add to earn free shipping. 0 once earned. */
  amountToFreeShippingPiastres: number;
}

/**
 * The one place order totals are calculated. Deliberately pure: no database, no
 * request, so the rules can be tested directly and the checkout page, the order
 * service and the admin all agree on the same arithmetic.
 *
 * Shipping is the governorate's rate, waived once the subtotal clears the
 * threshold. An empty cart owes nothing.
 */
export function computeTotals(
  lines: PricingLine[],
  governorateShippingPiastres: number,
  discountPiastres = 0,
): Totals {
  const subtotalPiastres = lines.reduce((sum, line) => sum + line.unitPricePiastres * line.qty, 0);

  if (subtotalPiastres === 0) {
    return {
      subtotalPiastres: 0,
      discountPiastres: 0,
      shippingPiastres: 0,
      totalPiastres: 0,
      freeShipping: false,
      amountToFreeShippingPiastres: FREE_SHIPPING_THRESHOLD_PIASTRES,
    };
  }

  const freeShipping = subtotalPiastres >= FREE_SHIPPING_THRESHOLD_PIASTRES;
  const shippingPiastres = freeShipping ? 0 : governorateShippingPiastres;
  // A discount comes off the goods, never off the shipping, and never below zero.
  const discount = Math.max(0, Math.min(discountPiastres, subtotalPiastres));

  return {
    subtotalPiastres,
    discountPiastres: discount,
    shippingPiastres,
    totalPiastres: subtotalPiastres - discount + shippingPiastres,
    freeShipping,
    amountToFreeShippingPiastres: freeShipping
      ? 0
      : Math.max(0, FREE_SHIPPING_THRESHOLD_PIASTRES - subtotalPiastres),
  };
}
