import { pool, type Tx } from '../db/pool.js';

type Runner = Tx | typeof pool;

export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled' | 'returned';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';
export type PaymentMethod = 'cod' | 'instapay' | 'card';

export const ORDER_STATUSES: OrderStatus[] = [
  'pending', 'confirmed', 'shipped', 'delivered', 'cancelled', 'returned',
];

export interface Order {
  id: number;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  governorateId: number;
  governorateNameAr: string;
  governorateNameEn: string;
  city: string;
  addressLine: string;
  notes: string;
  paymentMethod: PaymentMethod;
  paymentReference: string;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  subtotalPiastres: number;
  discountPiastres: number;
  couponCode: string | null;
  shippingPiastres: number;
  totalPiastres: number;
  placedAt: Date;
  updatedAt: Date;
}

export interface OrderItem {
  id: number;
  variantId: number | null;
  productSlug: string;
  productNameAr: string;
  productNameEn: string;
  variantLabelAr: string;
  variantLabelEn: string;
  unitPricePiastres: number;
  qty: number;
  lineTotalPiastres: number;
}

export interface OrderEvent {
  id: number;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  actor: string;
  note: string;
  createdAt: Date;
}

export interface OrderDetail extends Order {
  items: OrderItem[];
  events: OrderEvent[];
}

interface OrderRow {
  id: number;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  governorate_id: number;
  governorate_name_ar: string;
  governorate_name_en: string;
  city: string;
  address_line: string;
  notes: string;
  payment_method: PaymentMethod;
  payment_reference: string;
  payment_status: PaymentStatus;
  status: OrderStatus;
  subtotal_piastres: number;
  discount_piastres: number;
  coupon_code: string | null;
  shipping_piastres: number;
  total_piastres: number;
  placed_at: Date;
  updated_at: Date;
}

const mapOrder = (row: OrderRow): Order => ({
  id: row.id,
  orderNumber: row.order_number,
  customerName: row.customer_name,
  customerPhone: row.customer_phone,
  customerEmail: row.customer_email,
  governorateId: row.governorate_id,
  governorateNameAr: row.governorate_name_ar,
  governorateNameEn: row.governorate_name_en,
  city: row.city,
  addressLine: row.address_line,
  notes: row.notes,
  paymentMethod: row.payment_method,
  paymentReference: row.payment_reference,
  paymentStatus: row.payment_status,
  status: row.status,
  subtotalPiastres: row.subtotal_piastres,
  discountPiastres: row.discount_piastres,
  couponCode: row.coupon_code,
  shippingPiastres: row.shipping_piastres,
  totalPiastres: row.total_piastres,
  placedAt: row.placed_at,
  updatedAt: row.updated_at,
});

const ORDER_SELECT = `
  SELECT o.id, o.order_number, o.customer_name, o.customer_phone, o.customer_email,
         o.governorate_id, g.name_ar AS governorate_name_ar, g.name_en AS governorate_name_en,
         o.city, o.address_line, o.notes, o.payment_method, o.payment_reference,
         o.payment_status, o.status, o.subtotal_piastres, o.discount_piastres, o.coupon_code,
         o.shipping_piastres, o.total_piastres, o.placed_at, o.updated_at
    FROM orders o
    JOIN governorates g ON g.id = o.governorate_id
`;

export interface NewOrder {
  orderNumber: string;
  /** The account that placed it, when the shopper was signed in. */
  customerId: number | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  governorateId: number;
  city: string;
  addressLine: string;
  notes: string;
  paymentMethod: PaymentMethod;
  paymentReference: string;
  subtotalPiastres: number;
  discountPiastres: number;
  couponCode: string | null;
  shippingPiastres: number;
  totalPiastres: number;
}

export async function insertOrder(tx: Tx, input: NewOrder): Promise<number> {
  const { rows } = await tx.query<{ id: number }>(
    `INSERT INTO orders
       (order_number, customer_id, customer_name, customer_phone, customer_email, governorate_id, city,
        address_line, notes, payment_method, payment_reference,
        subtotal_piastres, discount_piastres, coupon_code, shipping_piastres, total_piastres)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
     RETURNING id`,
    [
      input.orderNumber, input.customerId, input.customerName, input.customerPhone, input.customerEmail,
      input.governorateId, input.city, input.addressLine, input.notes,
      input.paymentMethod, input.paymentReference,
      input.subtotalPiastres, input.discountPiastres, input.couponCode,
      input.shippingPiastres, input.totalPiastres,
    ],
  );
  return rows[0]!.id;
}

export interface NewOrderItem {
  variantId: number;
  productSlug: string;
  productNameAr: string;
  productNameEn: string;
  variantLabelAr: string;
  variantLabelEn: string;
  unitPricePiastres: number;
  qty: number;
}

export async function insertOrderItems(tx: Tx, orderId: number, items: NewOrderItem[]): Promise<void> {
  for (const item of items) {
    await tx.query(
      `INSERT INTO order_items
         (order_id, variant_id, product_slug, product_name_ar, product_name_en,
          variant_label_ar, variant_label_en, unit_price_piastres, qty, line_total_piastres)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        orderId, item.variantId, item.productSlug, item.productNameAr, item.productNameEn,
        item.variantLabelAr, item.variantLabelEn, item.unitPricePiastres, item.qty,
        item.unitPricePiastres * item.qty,
      ],
    );
  }
}

export async function insertOrderEvent(
  tx: Tx,
  input: { orderId: number; fromStatus: OrderStatus | null; toStatus: OrderStatus; actor: string; note?: string },
): Promise<void> {
  await tx.query(
    `INSERT INTO order_events (order_id, from_status, to_status, actor, note) VALUES ($1,$2,$3,$4,$5)`,
    [input.orderId, input.fromStatus, input.toStatus, input.actor, input.note ?? ''],
  );
}

/**
 * Whether a signed-in customer may open this order: it was placed by their account,
 * or by a guest using the same phone number before the account existed.
 */
export async function orderBelongsToCustomer(
  orderNumber: string,
  customerId: number,
  phoneLocal: string,
): Promise<boolean> {
  const { rows } = await pool.query(
    `SELECT 1 FROM orders
      WHERE upper(order_number) = upper($1)
        AND (customer_id = $2 OR (customer_id IS NULL AND customer_phone = $3))
      LIMIT 1`,
    [orderNumber, customerId, phoneLocal],
  );
  return rows.length > 0;
}

export async function findOrderByNumberAndPhone(
  orderNumber: string,
  phone: string,
  runner: Runner = pool,
): Promise<OrderDetail | null> {
  const { rows } = await runner.query<OrderRow>(
    `${ORDER_SELECT} WHERE upper(o.order_number) = upper($1) AND o.customer_phone = $2 LIMIT 1`,
    [orderNumber.trim(), phone],
  );
  const row = rows[0];
  if (!row) return null;
  return loadDetail(row, runner);
}

export async function findOrderById(id: number, runner: Runner = pool): Promise<OrderDetail | null> {
  const { rows } = await runner.query<OrderRow>(`${ORDER_SELECT} WHERE o.id = $1 LIMIT 1`, [id]);
  const row = rows[0];
  if (!row) return null;
  return loadDetail(row, runner);
}

async function loadDetail(row: OrderRow, runner: Runner): Promise<OrderDetail> {
  const items = await runner.query<{
    id: number; variant_id: number | null; product_slug: string; product_name_ar: string;
    product_name_en: string; variant_label_ar: string; variant_label_en: string;
    unit_price_piastres: number; qty: number; line_total_piastres: number;
  }>(
    `SELECT id, variant_id, product_slug, product_name_ar, product_name_en,
            variant_label_ar, variant_label_en, unit_price_piastres, qty, line_total_piastres
       FROM order_items WHERE order_id = $1 ORDER BY id`,
    [row.id],
  );

  const events = await runner.query<{
    id: number; from_status: OrderStatus | null; to_status: OrderStatus; actor: string; note: string; created_at: Date;
  }>(
    `SELECT id, from_status, to_status, actor, note, created_at
       FROM order_events WHERE order_id = $1 ORDER BY created_at, id`,
    [row.id],
  );

  return {
    ...mapOrder(row),
    items: items.rows.map((item) => ({
      id: item.id,
      variantId: item.variant_id,
      productSlug: item.product_slug,
      productNameAr: item.product_name_ar,
      productNameEn: item.product_name_en,
      variantLabelAr: item.variant_label_ar,
      variantLabelEn: item.variant_label_en,
      unitPricePiastres: item.unit_price_piastres,
      qty: item.qty,
      lineTotalPiastres: item.line_total_piastres,
    })),
    events: events.rows.map((event) => ({
      id: event.id,
      fromStatus: event.from_status,
      toStatus: event.to_status,
      actor: event.actor,
      note: event.note,
      createdAt: event.created_at,
    })),
  };
}

export interface ListOrdersOptions {
  status?: OrderStatus | 'all';
  search?: string;
  limit: number;
  offset: number;
}

import { escapeLike } from './product.model.js';

export async function listOrders(
  options: ListOrdersOptions,
  runner: Runner = pool,
): Promise<{ items: Order[]; total: number }> {
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (options.status && options.status !== 'all') {
    values.push(options.status);
    conditions.push(`o.status = $${values.length}`);
  }
  if (options.search) {
    values.push(`%${escapeLike(options.search)}%`);
    const i = values.length;
    conditions.push(`(o.order_number ILIKE $${i} OR o.customer_phone LIKE $${i} OR o.customer_name ILIKE $${i})`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const countResult = await runner.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM orders o ${where}`, values);

  values.push(options.limit, options.offset);
  const { rows } = await runner.query<OrderRow>(
    `${ORDER_SELECT} ${where} ORDER BY o.placed_at DESC, o.id DESC LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values,
  );

  return { items: rows.map(mapOrder), total: Number(countResult.rows[0]?.count ?? 0) };
}

export async function updateOrderStatus(
  tx: Tx,
  id: number,
  input: { status: OrderStatus; paymentStatus: PaymentStatus },
): Promise<void> {
  await tx.query(`UPDATE orders SET status = $2, payment_status = $3, updated_at = now() WHERE id = $1`, [
    id,
    input.status,
    input.paymentStatus,
  ]);
}

export interface DashboardStats {
  todayOrders: number;
  collectedRevenuePiastres: number;
  pendingOrders: number;
  lowStockCount: number;
}

export async function dashboardStats(lowStockThreshold: number, runner: Runner = pool): Promise<DashboardStats> {
  const { rows } = await runner.query<{
    today_orders: string; collected_revenue: string; pending_orders: string; low_stock: string;
  }>(
    `SELECT
       (SELECT COUNT(*)::text FROM orders WHERE placed_at >= date_trunc('day', now())) AS today_orders,
       (SELECT COALESCE(SUM(total_piastres), 0)::text FROM orders WHERE payment_status = 'paid') AS collected_revenue,
       (SELECT COUNT(*)::text FROM orders WHERE status = 'pending') AS pending_orders,
       (SELECT COUNT(*)::text FROM product_variants v JOIN products p ON p.id = v.product_id
         WHERE v.is_active AND p.is_active AND v.stock_qty < $1) AS low_stock`,
    [lowStockThreshold],
  );
  const row = rows[0]!;
  return {
    todayOrders: Number(row.today_orders),
    collectedRevenuePiastres: Number(row.collected_revenue),
    pendingOrders: Number(row.pending_orders),
    lowStockCount: Number(row.low_stock),
  };
}

export interface LowStockVariant {
  id: number;
  sku: string;
  labelAr: string;
  labelEn: string;
  stockQty: number;
  productNameAr: string;
  productNameEn: string;
  productId: number;
}

export async function listLowStock(threshold: number, limit = 8, runner: Runner = pool): Promise<LowStockVariant[]> {
  const { rows } = await runner.query<{
    id: number; sku: string; label_ar: string; label_en: string; stock_qty: number;
    name_ar: string; name_en: string; product_id: number;
  }>(
    `SELECT v.id, v.sku, v.label_ar, v.label_en, v.stock_qty,
            p.name_ar, p.name_en, p.id AS product_id
       FROM product_variants v
       JOIN products p ON p.id = v.product_id
      WHERE v.is_active AND p.is_active AND v.stock_qty < $1
      ORDER BY v.stock_qty ASC, v.id
      LIMIT $2`,
    [threshold, limit],
  );
  return rows.map((row) => ({
    id: row.id,
    sku: row.sku,
    labelAr: row.label_ar,
    labelEn: row.label_en,
    stockQty: row.stock_qty,
    productNameAr: row.name_ar,
    productNameEn: row.name_en,
    productId: row.product_id,
  }));
}

export interface TopProduct {
  nameAr: string;
  nameEn: string;
  units: number;
  revenuePiastres: number;
}

export async function listTopProducts(limit = 5, runner: Runner = pool): Promise<TopProduct[]> {
  const { rows } = await runner.query<{ name_ar: string; name_en: string; units: string; revenue: string }>(
    `SELECT oi.product_name_ar AS name_ar, oi.product_name_en AS name_en,
            SUM(oi.qty)::text AS units, SUM(oi.line_total_piastres)::text AS revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
      WHERE o.status <> 'cancelled'
      GROUP BY oi.product_name_ar, oi.product_name_en
      ORDER BY SUM(oi.qty) DESC, SUM(oi.line_total_piastres) DESC
      LIMIT $1`,
    [limit],
  );
  return rows.map((row) => ({
    nameAr: row.name_ar,
    nameEn: row.name_en,
    units: Number(row.units),
    revenuePiastres: Number(row.revenue),
  }));
}

export async function setPaymobOrderId(orderNumber: string, paymobOrderId: string): Promise<void> {
  await pool.query(`UPDATE orders SET paymob_order_id = $2, updated_at = now() WHERE order_number = $1`, [
    orderNumber,
    paymobOrderId,
  ]);
}

export async function findOrderByPaymobOrderId(paymobOrderId: string): Promise<Order | null> {
  const { rows } = await pool.query<OrderRow>(
    `SELECT o.id, o.order_number, o.customer_name, o.customer_phone, o.customer_email,
            g.name_ar AS governorate_name_ar, g.name_en AS governorate_name_en,
            o.city, o.address_line, o.notes, o.payment_method, o.payment_reference,
            o.payment_status, o.status, o.subtotal_piastres, o.discount_piastres, o.coupon_code,
            o.shipping_piastres, o.total_piastres, o.placed_at, o.updated_at
       FROM orders o JOIN governorates g ON g.id = o.governorate_id
      WHERE o.paymob_order_id = $1`,
    [paymobOrderId],
  );
  return rows[0] ? mapOrder(rows[0]) : null;
}

export async function findOrderByNumber(orderNumber: string, runner: Runner = pool): Promise<OrderDetail | null> {
  const { rows } = await runner.query<OrderRow>(`${ORDER_SELECT} WHERE upper(o.order_number) = upper($1) LIMIT 1`, [
    orderNumber.trim(),
  ]);
  const row = rows[0];
  if (!row) return null;
  return loadDetail(row, runner);
}

/**
 * Records that the gateway gave the money back.
 *
 * Guarded the same way as markOrderPaid and for the same reason: a retried refund
 * callback must not write a second line, and an order that was never paid has
 * nothing to give back, so it is left alone and the caller is told nothing changed.
 */
export async function markOrderRefunded(orderNumber: string, providerReference: string): Promise<boolean> {
  const { rows } = await pool.query<{ id: number }>(
    `UPDATE orders
        SET payment_status = 'refunded',
            updated_at = now()
      WHERE order_number = $1
        AND payment_status = 'paid'
      RETURNING id`,
    [orderNumber],
  );
  if (!rows[0]) return false;

  await pool.query(
    `INSERT INTO order_events (order_id, from_status, to_status, actor, note)
     VALUES ($1, NULL, 'refunded', 'paymob', $2)`,
    [rows[0].id, `Refund or void reported by the gateway for transaction ${providerReference}`],
  );
  return true;
}

/**
 * Marks an order paid after a verified gateway callback.
 *
 * One statement, guarded on the current state, so two copies of the same callback
 * delivered at the same moment cannot both decide the order is unpaid and both
 * write a status event: the second finds nothing to update and is told the order
 * was already paid. The transaction id lands in its own column, which is unique,
 * so a callback can be deduped by transaction and not only by order state.
 */
export async function markOrderPaid(
  orderNumber: string,
  providerReference: string,
): Promise<{ id: number; alreadyPaid: boolean } | null> {
  const { rows } = await pool.query<{ id: number }>(
    `UPDATE orders
        SET payment_status = 'paid',
            payment_reference = $2,
            paymob_transaction_id = NULLIF($2, ''),
            updated_at = now()
      WHERE order_number = $1
        AND payment_status <> 'paid'
      RETURNING id`,
    [orderNumber, providerReference],
  );
  if (rows[0]) return { id: rows[0].id, alreadyPaid: false };

  // Nothing updated: either the order does not exist, or it was already paid by
  // the copy of this callback that got there first.
  const existing = await pool.query<{ id: number }>(`SELECT id FROM orders WHERE order_number = $1`, [orderNumber]);
  return existing.rows[0] ? { id: existing.rows[0].id, alreadyPaid: true } : null;
}
