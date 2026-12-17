import { withTransaction, type Tx } from '../db/pool.js';
import * as cartModel from '../models/cart.model.js';
import * as orderModel from '../models/order.model.js';
import type { OrderDetail, OrderStatus, PaymentMethod, PaymentStatus } from '../models/order.model.js';
import { findGovernorateById } from '../models/governorate.model.js';
import { generateOrderNumber } from '../lib/order-number.js';
import { normalizeEgyptianMobile } from '../lib/phone.js';
import { HttpError } from '../lib/http-error.js';
import { logger } from '../lib/logger.js';
import { computeTotals } from './pricing.service.js';
import { evaluateCoupon } from './coupon.service.js';
import { findCouponByCode, redeemCoupon } from '../models/coupon.model.js';

export interface CheckoutInput {
  sessionId: string;
  /** The signed-in account, when there is one. Guest checkout stays possible. */
  customerId?: number | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  governorateId: number;
  city: string;
  addressLine: string;
  notes: string;
  paymentMethod: PaymentMethod;
  paymentReference: string;
  /** A code the shopper typed at checkout. Checked again here, never trusted. */
  couponCode?: string | null;
}

export interface StockProblem {
  variantId: number;
  nameAr: string;
  nameEn: string;
  requested: number;
  available: number;
  reason: 'out_of_stock' | 'unavailable';
}

export type CheckoutFailure = 'EMPTY_CART' | 'STOCK' | 'GOVERNORATE' | 'PAYMENT' | 'COUPON';

export class CheckoutError extends Error {
  constructor(
    readonly code: CheckoutFailure,
    readonly problems: StockProblem[] = [],
    message = '',
  ) {
    super(message || code);
    this.name = 'CheckoutError';
  }
}

interface LockedVariant {
  id: number;
  price_piastres: number;
  stock_qty: number;
  variant_active: boolean;
  product_active: boolean;
  label_ar: string;
  label_en: string;
  slug: string;
  name_ar: string;
  name_en: string;
}

/**
 * Locks the rows the order is about to spend.
 *
 * `FOR UPDATE OF v` takes a row lock on each variant for the life of the
 * transaction, and ordering by id keeps every checkout that touches the same
 * variants acquiring locks in the same order, which is what stops two concurrent
 * checkouts from deadlocking each other. Stock is then checked against the locked
 * value, so the last unit cannot be sold twice.
 */
async function lockVariants(tx: Tx, variantIds: number[]): Promise<Map<number, LockedVariant>> {
  const { rows } = await tx.query<LockedVariant>(
    `SELECT v.id, v.price_piastres, v.stock_qty, v.is_active AS variant_active,
            v.label_ar, v.label_en, p.slug, p.name_ar, p.name_en, p.is_active AS product_active
       FROM product_variants v
       JOIN products p ON p.id = v.product_id
      WHERE v.id = ANY($1::int[])
      ORDER BY v.id
      FOR UPDATE OF v`,
    [variantIds],
  );
  return new Map(rows.map((row) => [row.id, row]));
}

function isOrderNumberCollision(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === 'object' &&
      'code' in error &&
      (error as { code?: string }).code === '23505' &&
      'constraint' in error &&
      (error as { constraint?: string }).constraint === 'orders_order_number_key',
  );
}

/**
 * Places the order in one transaction. Either every row lands (order, items,
 * event, stock, empty cart) or none of it does.
 *
 * Prices come from the locked rows, never from the request body and never from
 * the cart snapshot: a customer cannot post their own price.
 */
export async function placeOrder(input: CheckoutInput): Promise<{ orderId: number; orderNumber: string }> {
  let lastError: unknown;
  // A 4-character suffix collision is rare, but it is a real possibility on a busy
  // day and it must not surface to the customer as a 500.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await placeOrderOnce(input);
    } catch (error) {
      if (isOrderNumberCollision(error)) {
        lastError = error;
        continue;
      }
      throw error;
    }
  }
  logger.error('order number collision kept happening', lastError);
  throw new HttpError(503, 'Could not allocate an order number', 'order_number_conflict');
}

async function placeOrderOnce(input: CheckoutInput): Promise<{ orderId: number; orderNumber: string }> {
  return withTransaction(async (tx) => {
    const governorate = await findGovernorateById(input.governorateId, tx);
    if (!governorate) throw new CheckoutError('GOVERNORATE');
    if (input.paymentMethod === 'cod' && !governorate.codAvailable) throw new CheckoutError('PAYMENT');

    const cartId = await cartModel.getOrCreateCart(input.sessionId, tx);
    const items = await cartModel.listCartItems(cartId, tx);
    if (items.length === 0) throw new CheckoutError('EMPTY_CART');

    const locked = await lockVariants(
      tx,
      items.map((item) => item.variantId),
    );

    const problems: StockProblem[] = [];
    for (const item of items) {
      const row = locked.get(item.variantId);
      if (!row) {
        problems.push({
          variantId: item.variantId,
          nameAr: item.productNameAr,
          nameEn: item.productNameEn,
          requested: item.qty,
          available: 0,
          reason: 'unavailable',
        });
        continue;
      }
      if (!row.variant_active || !row.product_active) {
        problems.push({
          variantId: item.variantId,
          nameAr: row.name_ar,
          nameEn: row.name_en,
          requested: item.qty,
          available: 0,
          reason: 'unavailable',
        });
        continue;
      }
      if (item.qty > row.stock_qty) {
        problems.push({
          variantId: item.variantId,
          nameAr: row.name_ar,
          nameEn: row.name_en,
          requested: item.qty,
          available: row.stock_qty,
          reason: 'out_of_stock',
        });
      }
    }
    if (problems.length > 0) throw new CheckoutError('STOCK', problems);

    // The code is read again from the database inside the transaction: the
    // checkout page's figure is a preview, not a promise.
    let coupon = null as Awaited<ReturnType<typeof findCouponByCode>>;
    let discountPiastres = 0;
    if (input.couponCode) {
      coupon = await findCouponByCode(input.couponCode, tx);
      const subtotalPreview = items.reduce(
        (sum, item) => sum + locked.get(item.variantId)!.price_piastres * item.qty,
        0,
      );
      const evaluation = evaluateCoupon(coupon, subtotalPreview);
      if (!evaluation.ok) throw new CheckoutError('COUPON');
      discountPiastres = evaluation.discountPiastres;
    }

    const totals = computeTotals(
      items.map((item) => ({ unitPricePiastres: locked.get(item.variantId)!.price_piastres, qty: item.qty })),
      governorate.shippingPiastres,
      discountPiastres,
    );

    // Spending the code happens here, in the same transaction as the order: if
    // the last use went a moment ago, the whole order rolls back rather than
    // handing out a discount the shop no longer owes.
    if (coupon && !(await redeemCoupon(tx, coupon.code))) {
      throw new CheckoutError('COUPON');
    }

    // Stock is spent with one conditional statement per line, before anything is
    // written. `WHERE stock_qty >= $2` is the check and the decrement in the same
    // breath, so a second checkout that read the same stock a moment ago cannot
    // also succeed: the row it wants to spend no longer satisfies the condition.
    // Zero rows affected means sold out, and the whole transaction rolls back.
    for (const item of items) {
      const row = locked.get(item.variantId)!;
      const spent = await tx.query(
        `UPDATE product_variants
            SET stock_qty = stock_qty - $2
          WHERE id = $1 AND stock_qty >= $2`,
        [item.variantId, item.qty],
      );

      if (spent.rowCount === 0) {
        const current = await tx.query<{ stock_qty: number }>(
          `SELECT stock_qty FROM product_variants WHERE id = $1`,
          [item.variantId],
        );
        throw new CheckoutError('STOCK', [
          {
            variantId: item.variantId,
            nameAr: row.name_ar,
            nameEn: row.name_en,
            requested: item.qty,
            available: current.rows[0]?.stock_qty ?? 0,
            reason: 'out_of_stock',
          },
        ]);
      }
    }

    const orderNumber = generateOrderNumber();
    const orderId = await orderModel.insertOrder(tx, {
      orderNumber,
      customerId: input.customerId ?? null,
      customerName: input.customerName,
      customerPhone: normalizeEgyptianMobile(input.customerPhone) ?? input.customerPhone,
      customerEmail: input.customerEmail,
      governorateId: governorate.id,
      city: input.city,
      addressLine: input.addressLine,
      notes: input.notes,
      paymentMethod: input.paymentMethod,
      paymentReference: input.paymentMethod === 'instapay' ? input.paymentReference : '',
      subtotalPiastres: totals.subtotalPiastres,
      discountPiastres: totals.discountPiastres,
      couponCode: coupon ? coupon.code : null,
      shippingPiastres: totals.shippingPiastres,
      totalPiastres: totals.totalPiastres,
    });

    await orderModel.insertOrderItems(
      tx,
      orderId,
      items.map((item) => {
        const row = locked.get(item.variantId)!;
        return {
          variantId: item.variantId,
          productSlug: row.slug,
          productNameAr: row.name_ar,
          productNameEn: row.name_en,
          variantLabelAr: row.label_ar,
          variantLabelEn: row.label_en,
          unitPricePiastres: row.price_piastres,
          qty: item.qty,
        };
      }),
    );

    await orderModel.insertOrderEvent(tx, {
      orderId,
      fromStatus: null,
      toStatus: 'pending',
      actor: 'customer',
      note: input.paymentMethod === 'instapay' ? 'Order placed, waiting on transfer check' : 'Order placed, cash on delivery',
    });

    await cartModel.clearCart(cartId, tx);

    return { orderId, orderNumber };
  });
}

/**
 * Which status changes are legal. The admin UI renders only these, and the
 * service refuses anything else, so a stale tab cannot move a delivered order
 * back to pending.
 */
export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered', 'returned'],
  delivered: ['returned'],
  cancelled: [],
  returned: [],
};

const RESTOCKING: OrderStatus[] = ['cancelled', 'returned'];

export function nextStatuses(current: OrderStatus): OrderStatus[] {
  return ALLOWED_TRANSITIONS[current];
}

export interface StatusChange {
  status: OrderStatus;
  note?: string;
  actor: string;
}

/**
 * Moves an order forward, restocks what a cancellation or return gives back, and
 * settles payment where the market's payment methods allow it:
 *   - a COD order becomes paid when it is marked delivered (the courier has the cash)
 *   - confirming an InstaPay order means the transfer was seen, so it becomes paid
 *   - a paid order that comes back becomes refunded
 */
export async function changeOrderStatus(orderId: number, change: StatusChange): Promise<OrderDetail> {
  return withTransaction(async (tx) => {
    const { rows } = await tx.query<{ id: number; status: OrderStatus; payment_status: PaymentStatus; payment_method: PaymentMethod }>(
      `SELECT id, status, payment_status, payment_method FROM orders WHERE id = $1 FOR UPDATE`,
      [orderId],
    );
    const order = rows[0];
    if (!order) throw new HttpError(404, 'Order not found', 'not_found');

    if (!ALLOWED_TRANSITIONS[order.status].includes(change.status)) {
      throw new HttpError(
        409,
        `Cannot move an order from ${order.status} to ${change.status}`,
        'invalid_transition',
        { from: order.status, to: change.status, allowed: ALLOWED_TRANSITIONS[order.status] },
      );
    }

    let paymentStatus: PaymentStatus = order.payment_status;
    if (change.status === 'delivered' && order.payment_method === 'cod') paymentStatus = 'paid';
    if (change.status === 'confirmed' && order.payment_method === 'instapay') paymentStatus = 'paid';
    if (change.status === 'returned' && order.payment_status === 'paid') paymentStatus = 'refunded';

    if (RESTOCKING.includes(change.status)) {
      const { rows: items } = await tx.query<{ variant_id: number | null; qty: number }>(
        `SELECT variant_id, qty FROM order_items WHERE order_id = $1 AND variant_id IS NOT NULL`,
        [orderId],
      );
      for (const item of items) {
        await tx.query(`UPDATE product_variants SET stock_qty = stock_qty + $2 WHERE id = $1`, [
          item.variant_id,
          item.qty,
        ]);
      }
    }

    await orderModel.updateOrderStatus(tx, orderId, { status: change.status, paymentStatus });
    await orderModel.insertOrderEvent(tx, {
      orderId,
      fromStatus: order.status,
      toStatus: change.status,
      actor: change.actor,
      note: change.note ?? '',
    });

    const detail = await orderModel.findOrderById(orderId, tx);
    if (!detail) throw new HttpError(404, 'Order not found', 'not_found');
    return detail;
  });
}

/** Customer-facing lookup: the order number alone is not enough, the phone must match too. */
export async function findOrderForCustomer(orderNumber: string, phone: string): Promise<OrderDetail | null> {
  const normalized = normalizeEgyptianMobile(phone) ?? phone.replace(/\D/g, '');
  return orderModel.findOrderByNumberAndPhone(orderNumber, normalized);
}
