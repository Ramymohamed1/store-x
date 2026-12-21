import type { Request, Response } from 'express';
import { findOrderForCustomer } from '../services/order.service.js';
import { visibleOrder } from '../services/order-access.js';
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
  const order = await visibleOrder(req, orderNumber);

  if (!order) {
    res.status(404).render('orders/track', {
      title: res.locals.t('order.trackTitle'),
      errors: {},
      values: { orderNumber, phone: '' },
      notice: res.locals.t('order.notFound'),
    });
    return;
  }

  res.render('orders/show', { title: order.orderNumber, order });
}

/**
 * The phone number arrives in a form post, not in the URL.
 *
 * GET /orders/:number?phone=... used to be the documented way to open someone
 * else's order, which meant the number was written to the access log, the browser
 * history and any referrer. The lookup is a POST now: it proves the order, puts it
 * in the session and redirects to the clean URL.
 */
export async function claimOrder(req: Request, res: Response): Promise<void> {
  const orderNumber = String(req.params.orderNumber ?? '').toUpperCase();
  const order = await visibleOrder(req, orderNumber);

  if (!order) {
    res.status(404).render('orders/track', {
      title: res.locals.t('order.trackTitle'),
      errors: {},
      values: { orderNumber, phone: '' },
      notice: res.locals.t('order.notFound'),
    });
    return;
  }

  req.session.orderAccess = [...(req.session.orderAccess ?? []), order.orderNumber];
  res.redirect(`/orders/${order.orderNumber}`);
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

  // The session now remembers this order, so the phone number stays out of the
  // URL - out of browser history, the access log and any referrer.
  req.session.orderAccess = [...(req.session.orderAccess ?? []), order.orderNumber];
  res.redirect(`/orders/${order.orderNumber}`);
}
