import type { Request, Response } from 'express';
import { findOrderByNumber, orderBelongsToCustomer } from '../models/order.model.js';
import { findOrderForCustomer } from '../services/order.service.js';
import { trackSchema } from '../validators/auth.validator.js';
import { fieldErrors } from '../validators/errors.js';
import { fromE164, normalizeEgyptianMobile } from '../lib/phone.js';

/**
 * Order pages are private-ish: the order number alone is guessable in shape, so
 * the browser that placed the order is remembered in the session, and anyone else
 * must supply the phone number it was placed with.
 */
export async function showOrder(req: Request, res: Response): Promise<void> {
  const orderNumber = String(req.params.orderNumber ?? '').toUpperCase();
  const remembered = (req.session.orderAccess ?? []).map((entry) => entry.toUpperCase());

  let order = null;
  if (remembered.includes(orderNumber)) {
    order = await findOrderByNumber(orderNumber);
  } else if (
    req.session.customer &&
    (await orderBelongsToCustomer(
      orderNumber,
      req.session.customer.id,
      fromE164(req.session.customer.phone) ?? '',
    ))
  ) {
    // Signed in: the order list on the account page links straight here.
    order = await findOrderByNumber(orderNumber);
  } else if (typeof req.query.phone === 'string' && req.query.phone.trim().length > 0) {
    order = await findOrderForCustomer(orderNumber, req.query.phone);
  }

  if (!order) {
    res.status(404).render('orders/track', {
      title: res.locals.t('order.trackTitle'),
      errors: {},
      values: { orderNumber, phone: typeof req.query.phone === 'string' ? req.query.phone : '' },
      notice: res.locals.t('order.notFound'),
    });
    return;
  }

  res.render('orders/show', { title: order.orderNumber, order });
}

export async function trackForm(req: Request, res: Response): Promise<void> {
  res.render('orders/track', {
    title: res.locals.t('order.trackTitle'),
    errors: {},
    values: { orderNumber: '', phone: '' },
    notice: null,
  });
}

export async function trackSubmit(req: Request, res: Response): Promise<void> {
  const parsed = trackSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).render('orders/track', {
      title: res.locals.t('order.trackTitle'),
      errors: fieldErrors(parsed.error),
      values: { orderNumber: String(req.body.orderNumber ?? ''), phone: String(req.body.phone ?? '') },
      notice: null,
    });
    return;
  }

  const order = await findOrderForCustomer(parsed.data.orderNumber, parsed.data.phone);
  if (!order) {
    res.status(404).render('orders/track', {
      title: res.locals.t('order.trackTitle'),
      errors: {},
      values: { orderNumber: parsed.data.orderNumber, phone: parsed.data.phone },
      notice: res.locals.t('order.notFound'),
    });
    return;
  }

  const normalizedPhone = normalizeEgyptianMobile(parsed.data.phone) ?? parsed.data.phone;
  req.session.orderAccess = [...(req.session.orderAccess ?? []), order.orderNumber];
  res.redirect(`/orders/${order.orderNumber}?phone=${encodeURIComponent(normalizedPhone)}`);
}
