import type { Request, Response } from 'express';
import { findGovernorateById, listGovernorates } from '../models/governorate.model.js';
import { loadCart } from '../services/cart.service.js';
import { CheckoutError, placeOrder } from '../services/order.service.js';
import { checkoutEcho, checkoutSchema } from '../validators/checkout.validator.js';
import { fieldErrors } from '../validators/errors.js';
import { setFlash } from '../middleware/flash.js';
import { payments } from '../services/payments/index.js';
import { fromE164 } from '../lib/phone.js';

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

  res.render('checkout/index', {
    title: res.locals.t('checkout.title'),
    cart,
    governorates,
    cardAvailable: payments.isConfigured,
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
    });

    req.session.orderAccess = [...(req.session.orderAccess ?? []), orderNumber];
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
            : 'validation.governorate';
      setFlash(req, { type: 'error', text: res.locals.t(messageKey) });
      res.redirect('/checkout');
      return;
    }

    throw error;
  }
}
