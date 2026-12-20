import type { Request, Response } from 'express';
import { findGovernorateById, listGovernorates } from '../models/governorate.model.js';
import { loadCart } from '../services/cart.service.js';
import { CheckoutError, placeOrder } from '../services/order.service.js';
import { notifyOrder } from '../services/whatsapp.service.js';
import { checkoutEcho, checkoutSchema } from '../validators/checkout.validator.js';
import { fieldErrors } from '../validators/errors.js';
import { setFlash } from '../middleware/flash.js';
import { payments } from '../services/payments/index.js';
import { fromE164 } from '../lib/phone.js';
import { findCouponByCode } from '../models/coupon.model.js';
import { couponMessageKey, evaluateCoupon } from '../services/coupon.service.js';
import { findOrderByNumber } from '../models/order.model.js';
import { sendMail } from '../services/mail/index.js';
import { orderConfirmation } from '../services/mail/messages.js';

/**
 * What the code in this session is worth against a basket of this size. The
 * session carries the code only; the discount is worked out here every time, so
 * a coupon that expired, ran out or was switched off stops applying at once.
 */
async function appliedCoupon(req: Request, res: Response, subtotalPiastres: number) {
  const code = req.session.coupon;
  if (!code) return null;

  const coupon = await findCouponByCode(code);
  const evaluation = evaluateCoupon(coupon, subtotalPiastres);
  if (!coupon || !evaluation.ok) {
    delete req.session.coupon;
    setFlash(req, { type: 'error', text: res.locals.t(couponMessageKey(evaluation.reason ?? 'unknown')) });
    return null;
  }
  return { code: coupon.code, discountPiastres: evaluation.discountPiastres };
}

export async function applyCoupon(req: Request, res: Response): Promise<void> {
  const raw = typeof req.body.code === 'string' ? req.body.code : '';
  const cart = await loadCart(req.sessionID);

  if (raw.trim() === '') {
    delete req.session.coupon;
    res.redirect('/checkout');
    return;
  }

  const coupon = await findCouponByCode(raw);
  const evaluation = evaluateCoupon(coupon, cart.totals.subtotalPiastres);

  if (!evaluation.ok) {
    delete req.session.coupon;
    const key = couponMessageKey(evaluation.reason ?? 'unknown');
    const text = evaluation.reason === 'below_minimum' && coupon
      ? res.locals.t(key, { amount: res.locals.formatMoneyShort(coupon.minOrderPiastres) })
      : res.locals.t(key);
    setFlash(req, { type: 'error', text });
    res.redirect('/checkout');
    return;
  }

  req.session.coupon = coupon!.code;
  setFlash(req, { type: 'success', text: res.locals.t('coupon.applied', { code: coupon!.code }) });
  res.redirect('/checkout');
}

export async function removeCoupon(req: Request, res: Response): Promise<void> {
  delete req.session.coupon;
  res.redirect('/checkout');
}

export async function showCheckout(req: Request, res: Response): Promise<void> {
  const governorates = await listGovernorates();
  const cart = await loadCart(req.sessionID);

  if (cart.items.length === 0) {
    setFlash(req, { type: 'error', text: res.locals.t('cart.empty') });
    res.redirect('/cart');
    return;
  }

  // A signed-in customer should not retype what the account already knows. The
  // fields stay editable, so a gift or a work address is still one edit away.
  const account = req.session.customer;
  const values = account
    ? checkoutEcho({ customerName: account.name, customerPhone: fromE164(account.phone) ?? '' })
    : checkoutEcho({});

  const coupon = await appliedCoupon(req, res, cart.totals.subtotalPiastres);

  res.render('checkout/index', {
    title: res.locals.t('checkout.title'),
    cart,
    governorates,
    cardAvailable: payments.isConfigured,
    coupon,
    values,
    errors: {},
  });
}

export async function submitCheckout(req: Request, res: Response): Promise<void> {
  const parsed = checkoutSchema.safeParse(req.body);
  const governorates = await listGovernorates();
  const cart = await loadCart(req.sessionID);

  if (cart.items.length === 0) {
    setFlash(req, { type: 'error', text: res.locals.t('cart.empty') });
    res.redirect('/cart');
    return;
  }

  if (!parsed.success) {
    res.status(422).render('checkout/index', {
      title: res.locals.t('checkout.title'),
      cart,
      governorates,
      cardAvailable: payments.isConfigured,
      coupon: await appliedCoupon(req, res, cart.totals.subtotalPiastres),
      values: checkoutEcho(req.body as Record<string, unknown>),
      errors: fieldErrors(parsed.error),
    });
    return;
  }

  const governorate = await findGovernorateById(parsed.data.governorateId);
  if (!governorate) {
    res.status(422).render('checkout/index', {
      title: res.locals.t('checkout.title'),
      cart,
      governorates,
      cardAvailable: payments.isConfigured,
      coupon: await appliedCoupon(req, res, cart.totals.subtotalPiastres),
      values: checkoutEcho(req.body as Record<string, unknown>),
      errors: { governorateId: 'validation.governorate' },
    });
    return;
  }

  try {
    const { orderNumber } = await placeOrder({
      sessionId: req.sessionID,
      customerId: req.session.customer?.id ?? null,
      customerName: parsed.data.customerName,
      customerPhone: parsed.data.customerPhone,
      customerEmail: parsed.data.customerEmail,
      governorateId: parsed.data.governorateId,
      city: parsed.data.city,
      addressLine: parsed.data.addressLine,
      notes: parsed.data.notes ?? '',
      paymentMethod: parsed.data.paymentMethod,
      paymentReference: parsed.data.paymentReference ?? '',
      couponCode: req.session.coupon ?? null,
    });

    delete req.session.coupon;

    req.session.orderAccess = [...(req.session.orderAccess ?? []), orderNumber];

    // The confirmation goes out after the order exists, and only when the shopper
    // left an address to send it to. A mail provider having a bad minute must not
    // turn a placed order into an error page, so the send never raises.
    // The owner's phone is the notification the shop actually watches, so the
    // order is handed to WhatsApp right after it exists. Like the mail, a
    // sender having a bad minute must not turn a placed order into an error.
    const placed = await findOrderByNumber(orderNumber);
    if (placed) await notifyOrder(placed);

    if (parsed.data.customerEmail) {
      if (placed) {
        await sendMail(
          orderConfirmation(placed, `${req.protocol}://${req.get('host') ?? ''}`),
          `order ${orderNumber}`,
        );
      }
    }
    setFlash(req, { type: 'success', text: res.locals.t('flash.orderPlaced') });

    // A card order goes straight to the gateway; cash and transfer go to the
    // confirmation page, which is where they finish.
    res.redirect(
      parsed.data.paymentMethod === 'card' ? `/orders/${orderNumber}/pay` : `/orders/${orderNumber}`,
    );
  } catch (error) {
    if (error instanceof CheckoutError && error.code === 'STOCK') {
      // Somebody else bought the last one between adding to cart and checking out.
      // Show the cart again with the affected lines marked, rather than a dead end.
      const refreshed = await loadCart(req.sessionID);
      res.status(409).render('cart/index', {
        title: res.locals.t('cart.title'),
        cart: refreshed,
        problems: error.problems,
      });
      return;
    }

    if (error instanceof CheckoutError) {
      const messageKey =
        error.code === 'PAYMENT'
          ? 'checkout.codHint'
          : error.code === 'EMPTY_CART'
            ? 'cart.empty'
            : error.code === 'COUPON'
              ? 'coupon.error.gone'
              : 'validation.governorate';
      // A coupon that stopped being valid between the page and the submit is
      // dropped from the session, so the next attempt is priced without it.
      if (error.code === 'COUPON') delete req.session.coupon;
      setFlash(req, { type: 'error', text: res.locals.t(messageKey) });
      res.redirect('/checkout');
      return;
    }

    throw error;
  }
}
