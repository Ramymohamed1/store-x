import { describe, expect, it } from 'vitest';
import { computeTotals } from '../src/services/pricing.service.js';
import { FREE_SHIPPING_THRESHOLD_PIASTRES } from '../src/config/constants.js';

const CAIRO = 4500;
const ASWAN = 7000;

describe('order totals', () => {
  it('charges the governorate rate below the free-shipping threshold', () => {
    const totals = computeTotals([{ unitPricePiastres: 38000, qty: 1 }], CAIRO);
    expect(totals.subtotalPiastres).toBe(38000);
    expect(totals.shippingPiastres).toBe(CAIRO);
    expect(totals.totalPiastres).toBe(42500);
    expect(totals.freeShipping).toBe(false);
    expect(totals.amountToFreeShippingPiastres).toBe(FREE_SHIPPING_THRESHOLD_PIASTRES - 38000);
  });

  it('uses the farther governorate rate for the same basket', () => {
    const totals = computeTotals([{ unitPricePiastres: 38000, qty: 1 }], ASWAN);
    expect(totals.shippingPiastres).toBe(ASWAN);
    expect(totals.totalPiastres).toBe(45000);
  });

  it('waives shipping exactly at the threshold, not one piastre below', () => {
    const atThreshold = computeTotals([{ unitPricePiastres: FREE_SHIPPING_THRESHOLD_PIASTRES, qty: 1 }], CAIRO);
    expect(atThreshold.shippingPiastres).toBe(0);
    expect(atThreshold.freeShipping).toBe(true);

    const below = computeTotals([{ unitPricePiastres: FREE_SHIPPING_THRESHOLD_PIASTRES - 1, qty: 1 }], CAIRO);
    expect(below.shippingPiastres).toBe(CAIRO);
    expect(below.freeShipping).toBe(false);
  });

  it('multiplies quantities and sums lines', () => {
    const totals = computeTotals(
      [
        { unitPricePiastres: 245000, qty: 2 },
        { unitPricePiastres: 19000, qty: 3 },
      ],
      CAIRO,
    );
    expect(totals.subtotalPiastres).toBe(547000);
    expect(totals.totalPiastres).toBe(547000);
  });

  it('owes nothing for an empty cart', () => {
    const totals = computeTotals([], CAIRO);
    expect(totals.totalPiastres).toBe(0);
    expect(totals.shippingPiastres).toBe(0);
  });
});
