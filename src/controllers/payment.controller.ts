import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { payments } from '../services/payments/index.js';
import { findOrderByNumber, markOrderPaid } from '../models/order.model.js';
import { changeOrderStatus } from '../services/order.service.js';
import { setFlash } from '../middleware/flash.js';
import { logger } from '../lib/logger.js';

/**
 * Sends the browser to the gateway's iframe for an order that is already placed.
 * The order exists before any card is typed, so a failed payment leaves a
 * pending order rather than an orphan payment.
 */
export async function startPayment(req: Request, res: Response): Promise<void> {
  const order = await findOrderByNumber(String(req.params.orderNumber));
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

  const order = await findOrderByNumber(callback.orderNumber);
  if (!order) {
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
  const order = await findOrderByNumber(String(req.params.orderNumber));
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
