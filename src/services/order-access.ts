import type { Request } from 'express';
import { findOrderByNumber, orderBelongsToCustomer, type Order } from '../models/order.model.js';
import { findOrderForCustomer } from './order.service.js';
import { fromE164 } from '../lib/phone.js';

/**
 * The one rule for seeing an order, used by every route that shows one.
 *
 * An order number is guessable in shape, so the number alone is never enough:
 * the browser that placed the order remembers it in the session, a signed-in
 * customer must own it, and everyone else must supply the phone it was placed
 * with. Payment pages go through this too - a payment page carries the buyer's
 * name, phone and home address.
 */
export async function visibleOrder(req: Request, rawNumber: unknown): Promise<Order | null> {
  const orderNumber = String(rawNumber ?? '').toUpperCase();
  if (!orderNumber) return null;

  const remembered = (req.session.orderAccess ?? []).map((entry) => entry.toUpperCase());
  if (remembered.includes(orderNumber)) {
    return findOrderByNumber(orderNumber);
  }

  const customer = req.session.customer;
  if (customer && (await orderBelongsToCustomer(orderNumber, customer.id, fromE164(customer.phone) ?? ''))) {
    return findOrderByNumber(orderNumber);
  }

  // The phone arrives in a POST body, never in the query string: a URL carrying a
  // customer's phone number is written to every access log between here and the
  // browser, and kept in its history.
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  if (phone !== '') {
    return findOrderForCustomer(orderNumber, phone);
  }

  return null;
}
