import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { payments } from '../services/payments/index.js';
import { findOrderByPaymobOrderId, markOrderPaid, markOrderRefunded, setPaymobOrderId } from '../models/order.model.js';
import { visibleOrder } from '../services/order-access.js';
import { changeOrderStatus } from '../services/order.service.js';
import { setFlash } from '../middleware/flash.js';
import { logger } from '../lib/logger.js';

/**
 * Sends the browser to the gateway's iframe for an order that is already placed.
 * The order exists before any card is typed, so a failed payment leaves a
 * pending order rather than an orphan payment.
 */
export async function startPayment(req: Request, res: Response): Promise<void> {
  // The same rule as the order page: a payment page carries the buyer's name,
  // phone and address, so the order number alone must not open it.
  const order = await visibleOrder(req, req.params.orderNumber);
  if (!order) {
    res.status(404).render('errors/404', { title: res.locals.t('order.notFound') });
    return;
  }

  if (!payments.isConfigured) {
    setFlash(req, { type: 'error', text: res.locals.t('payment.notConfigured') });
    res.redirect(`/orders/${order.orderNumber}`);
    return;
  }

  try {
    const session = await payments.createSession({
      orderNumber: order.orderNumber,
      amountPiastres: order.totalPiastres,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      customerEmail: order.customerEmail,
      city: order.city,
    });

    // The gateway's order id is stored now, so its callback can be matched to
    // this order from the signed part of the callback rather than from a field
    // the signature does not cover.
    await setPaymobOrderId(order.orderNumber, session.providerOrderId);

    res.render('checkout/pay', {
      title: res.locals.t('payment.payByCard'),
      order,
      session,
    });
  } catch (error) {
    logger.error('could not start a payment session', error);
    setFlash(req, { type: 'error', text: res.locals.t('payment.startFailed') });
    res.redirect(`/orders/${order.orderNumber}`);
  }
}

/**
 * The gateway's server-to-server callback. The signature is checked before
 * anything is believed, and the order is only marked paid when the amount the
 * gateway reports matches what the order says it should be.
 */
export async function paymobCallback(req: Request, res: Response): Promise<void> {
  const query = req.query as Record<string, unknown>;

  if (!env.PAYMOB_HMAC_SECRET) {
    logger.error('paymob callback arrived but no HMAC secret is configured');
    res.status(503).json({ ok: false, reason: 'not configured' });
    return;
  }

  const callback = payments.parseCallback(query, env.PAYMOB_HMAC_SECRET);
  if (!callback) {
    logger.warn('paymob callback with a bad signature was refused');
    res.status(401).json({ ok: false, reason: 'bad signature' });
    return;
  }

  // Resolved from the provider's own order id, which is inside the signed
  // string. merchant_order_id is not signed, so it is only ever logged.
  const order = await findOrderByPaymobOrderId(callback.providerOrderId);
  if (!order) {
    logger.warn('paymob callback for an order we do not know', {
      providerOrderId: callback.providerOrderId,
      claimedOrderNumber: callback.orderNumber,
    });
    res.status(404).json({ ok: false, reason: 'unknown order' });
    return;
  }

  if (callback.amountPiastres !== order.totalPiastres) {
    logger.warn('paymob callback amount does not match the order', {
      orderNumber: order.orderNumber,
      reported: callback.amountPiastres,
      expected: order.totalPiastres,
    });
    res.status(409).json({ ok: false, reason: 'amount mismatch' });
    return;
  }

  // A transaction in a currency the shop does not price in is not this shop's money.
  if (callback.currency !== 'EGP') {
    logger.warn('paymob callback in another currency was refused', {
      orderNumber: order.orderNumber,
      currency: callback.currency,
    });
    res.status(409).json({ ok: false, reason: 'currency mismatch' });
    return;
  }

  // `success` alone is not "the money arrived": a pending transaction has not
  // settled, and a voided or refunded one had the money taken back. Neither may
  // mark an order paid, and a refund on an order that was paid has to reach the
  // shop owner, so it is recorded rather than dropped.
  if (callback.isVoided || callback.isRefunded) {
    const refunded = await markOrderRefunded(order.orderNumber, callback.providerReference);
    logger.warn('paymob callback reports the money was given back', {
      orderNumber: order.orderNumber,
      refunded: Boolean(refunded),
    });
    res.json({ ok: true, state: refunded ? 'refunded' : 'not paid' });
    return;
  }

  if (callback.pending) {
    res.json({ ok: true, state: 'pending' });
    return;
  }

  if (!callback.success) {
    res.json({ ok: true, state: 'failed' });
    return;
  }

  const marked = await markOrderPaid(order.orderNumber, callback.providerReference);
  if (marked && !marked.alreadyPaid) {
    await changeOrderStatus(order.id, {
      status: 'confirmed',
      actor: 'paymob',
      note: 'Card payment confirmed by the gateway',
    });
  }

  res.json({ ok: true, state: 'paid' });
}

/** The browser's return trip after the iframe finishes. Never trusted for state. */
export async function paymentReturn(req: Request, res: Response): Promise<void> {
  const order = await visibleOrder(req, req.params.orderNumber);
  if (!order) {
    res.status(404).render('errors/404', { title: res.locals.t('order.notFound') });
    return;
  }
  setFlash(req, {
    type: order.paymentStatus === 'paid' ? 'success' : 'error',
    text: res.locals.t(order.paymentStatus === 'paid' ? 'payment.confirmed' : 'payment.pending'),
  });
  res.redirect(`/orders/${order.orderNumber}`);
}
