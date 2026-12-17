import type { Coupon } from '../models/coupon.model.js';

export type CouponRejection =
  | 'unknown'
  | 'inactive'
  | 'not_started'
  | 'expired'
  | 'exhausted'
  | 'below_minimum';

export interface CouponEvaluation {
  ok: boolean;
  reason: CouponRejection | null;
  discountPiastres: number;
}

const rejected = (reason: CouponRejection): CouponEvaluation => ({ ok: false, reason, discountPiastres: 0 });

/**
 * What a code is worth against a basket, decided in one pure function so the
 * checkout page, the order and the admin all read the same rules, and so the
 * rules can be tested without a database.
 *
 * A percentage rounds down to the piastre: the shop never gives away a fraction
 * it cannot charge. A discount never exceeds the basket, and shipping is not
 * discounted - it is either free by threshold or it is owed.
 */
export function evaluateCoupon(
  coupon: Coupon | null,
  subtotalPiastres: number,
  now: Date = new Date(),
): CouponEvaluation {
  if (!coupon) return rejected('unknown');
  if (!coupon.isActive) return rejected('inactive');
  if (coupon.startsAt && coupon.startsAt.getTime() > now.getTime()) return rejected('not_started');
  if (coupon.endsAt && coupon.endsAt.getTime() < now.getTime()) return rejected('expired');
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) return rejected('exhausted');
  if (subtotalPiastres < coupon.minOrderPiastres) return rejected('below_minimum');

  const raw = coupon.kind === 'percent'
    ? Math.floor((subtotalPiastres * coupon.value) / 100)
    : coupon.value;

  return { ok: true, reason: null, discountPiastres: Math.max(0, Math.min(raw, subtotalPiastres)) };
}

/** The i18n key for a rejection, so every screen says the same thing about it. */
export function couponMessageKey(reason: CouponRejection): string {
  return `coupon.error.${reason}`;
}
