import type { Request, Response } from 'express';
import {
  codeExists,
  createCoupon,
  findCouponById,
  listCoupons,
  setCouponActive,
  updateCoupon,
  type Coupon,
} from '../../models/coupon.model.js';
import { couponEcho, couponSchema } from '../../validators/coupon.validator.js';
import { fieldErrors } from '../../validators/errors.js';
import { setFlash } from '../../middleware/flash.js';
import { toPiastres } from '../../lib/money.js';
import { notFound } from '../../lib/http-error.js';

/** What the form shows for an existing row, in the units the admin types in. */
function formOf(coupon: Coupon) {
  const local = (date: Date | null) => (date ? new Date(date).toISOString().slice(0, 16) : '');
  return {
    code: coupon.code,
    kind: coupon.kind,
    value: coupon.kind === 'fixed' ? (coupon.value / 100).toFixed(2) : String(coupon.value),
    minOrderEgp: (coupon.minOrderPiastres / 100).toFixed(2),
    maxUses: coupon.maxUses === null ? '' : String(coupon.maxUses),
    startsAt: local(coupon.startsAt),
    endsAt: local(coupon.endsAt),
    isActive: coupon.isActive,
  };
}

export async function couponList(req: Request, res: Response): Promise<void> {
  const coupons = await listCoupons();
  res.render('admin/coupons/index', { title: res.locals.t('admin.coupons'), coupons });
}

export async function newCouponForm(req: Request, res: Response): Promise<void> {
  res.render('admin/coupons/form', {
    title: res.locals.t('admin.newCoupon'),
    mode: 'create',
    coupon: null,
    values: { code: '', kind: 'percent', value: '', minOrderEgp: '0', maxUses: '', startsAt: '', endsAt: '', isActive: true },
    errors: {},
  });
}

export async function createCouponAction(req: Request, res: Response): Promise<void> {
  const parsed = couponSchema.safeParse(req.body);
  const values = couponEcho(req.body as Record<string, unknown>);

  if (!parsed.success) {
    res.status(422).render('admin/coupons/form', {
      title: res.locals.t('admin.newCoupon'),
      mode: 'create',
      coupon: null,
      values,
      errors: fieldErrors(parsed.error),
    });
    return;
  }

  if (await codeExists(parsed.data.code)) {
    res.status(422).render('admin/coupons/form', {
      title: res.locals.t('admin.newCoupon'),
      mode: 'create',
      coupon: null,
      values,
      errors: { code: 'validation.couponCodeTaken' },
    });
    return;
  }

  await createCoupon({
    code: parsed.data.code,
    kind: parsed.data.kind,
    value: parsed.data.kind === 'percent' ? Math.round(parsed.data.value) : toPiastres(parsed.data.value),
    minOrderPiastres: toPiastres(parsed.data.minOrderEgp),
    maxUses: parsed.data.maxUses > 0 ? parsed.data.maxUses : null,
    startsAt: parsed.data.startsAt,
    endsAt: parsed.data.endsAt,
    isActive: parsed.data.isActive,
  });

  setFlash(req, { type: 'success', text: res.locals.t('admin.couponSaved') });
  res.redirect('/admin/coupons');
}

export async function editCouponForm(req: Request, res: Response): Promise<void> {
  const coupon = await findCouponById(Number(req.params.id));
  if (!coupon) throw notFound('Coupon not found');

  res.render('admin/coupons/form', {
    title: res.locals.t('admin.editCoupon'),
    mode: 'edit',
    coupon,
    values: formOf(coupon),
    errors: {},
  });
}

export async function updateCouponAction(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const coupon = await findCouponById(id);
  if (!coupon) throw notFound('Coupon not found');

  const parsed = couponSchema.safeParse(req.body);
  const values = couponEcho(req.body as Record<string, unknown>);

  if (!parsed.success) {
    res.status(422).render('admin/coupons/form', {
      title: res.locals.t('admin.editCoupon'),
      mode: 'edit',
      coupon,
      values,
      errors: fieldErrors(parsed.error),
    });
    return;
  }

  if (await codeExists(parsed.data.code, id)) {
    res.status(422).render('admin/coupons/form', {
      title: res.locals.t('admin.editCoupon'),
      mode: 'edit',
      coupon,
      values,
      errors: { code: 'validation.couponCodeTaken' },
    });
    return;
  }

  await updateCoupon(id, {
    code: parsed.data.code,
    kind: parsed.data.kind,
    value: parsed.data.kind === 'percent' ? Math.round(parsed.data.value) : toPiastres(parsed.data.value),
    minOrderPiastres: toPiastres(parsed.data.minOrderEgp),
    maxUses: parsed.data.maxUses > 0 ? parsed.data.maxUses : null,
    startsAt: parsed.data.startsAt,
    endsAt: parsed.data.endsAt,
    isActive: parsed.data.isActive,
  });

  setFlash(req, { type: 'success', text: res.locals.t('admin.couponSaved') });
  res.redirect('/admin/coupons');
}

export async function toggleCouponAction(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const coupon = await findCouponById(id);
  if (!coupon) throw notFound('Coupon not found');

  await setCouponActive(id, !coupon.isActive);
  setFlash(req, { type: 'success', text: res.locals.t('admin.couponSaved') });
  res.redirect('/admin/coupons');
}
