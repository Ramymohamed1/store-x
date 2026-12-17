import { describe, expect, it } from 'vitest';
import { evaluateCoupon } from '../src/services/coupon.service.js';
import { computeTotals } from '../src/services/pricing.service.js';
import type { Coupon } from '../src/models/coupon.model.js';

const base: Coupon = {
  id: 1,
  code: 'WELCOME10',
  kind: 'percent',
  value: 10,
  minOrderPiastres: 0,
  maxUses: null,
  usedCount: 0,
  startsAt: null,
  endsAt: null,
  isActive: true,
  createdAt: new Date('2026-01-01T00:00:00Z'),
};

const at = new Date('2026-06-01T12:00:00Z');

describe('a discount code', () => {
  it('takes a percentage off the goods, rounded down to the piastre', () => {
    expect(evaluateCoupon(base, 12_345, at)).toEqual({ ok: true, reason: null, discountPiastres: 1_234 });
  });

  it('takes a fixed amount off, and never more than the basket', () => {
    const fixed: Coupon = { ...base, kind: 'fixed', value: 5_000 };
    expect(evaluateCoupon(fixed, 12_000, at).discountPiastres).toBe(5_000);
    expect(evaluateCoupon(fixed, 3_000, at).discountPiastres).toBe(3_000);
  });

  it('refuses a basket under the minimum', () => {
    const withMinimum: Coupon = { ...base, minOrderPiastres: 50_000 };
    expect(evaluateCoupon(withMinimum, 10_000, at)).toEqual({
      ok: false,
      reason: 'below_minimum',
      discountPiastres: 0,
    });
  });

  it('refuses a code that is switched off, not started, expired or used up', () => {
    expect(evaluateCoupon({ ...base, isActive: false }, 10_000, at).reason).toBe('inactive');
    expect(evaluateCoupon({ ...base, startsAt: new Date('2026-07-01T00:00:00Z') }, 10_000, at).reason).toBe('not_started');
    expect(evaluateCoupon({ ...base, endsAt: new Date('2026-05-01T00:00:00Z') }, 10_000, at).reason).toBe('expired');
    expect(evaluateCoupon({ ...base, maxUses: 5, usedCount: 5 }, 10_000, at).reason).toBe('exhausted');
  });

  it('refuses a code that does not exist', () => {
    expect(evaluateCoupon(null, 10_000, at).reason).toBe('unknown');
  });
});

describe('totals with a discount', () => {
  it('takes the discount off the goods and leaves shipping alone', () => {
    const totals = computeTotals([{ unitPricePiastres: 10_000, qty: 1 }], 5_000, 2_000);
    expect(totals).toMatchObject({
      subtotalPiastres: 10_000,
      discountPiastres: 2_000,
      shippingPiastres: 5_000,
      totalPiastres: 13_000,
    });
  });

  it('never goes below zero', () => {
    const totals = computeTotals([{ unitPricePiastres: 1_000, qty: 1 }], 0, 9_999);
    expect(totals.discountPiastres).toBe(1_000);
    expect(totals.totalPiastres).toBe(0);
  });
});
