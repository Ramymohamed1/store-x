import { pool } from '../db/pool.js';

export interface Customer {
  id: number;
  /** E.164, e.g. +201012345678. */
  phone: string;
  name: string;
  passwordHash: string;
  /** Null until an SMS code confirms the number. Nothing gates on it yet. */
  phoneVerifiedAt: Date | null;
  createdAt: Date;
}

interface CustomerRow {
  id: number;
  phone: string;
  name: string;
  password_hash: string;
  phone_verified_at: Date | null;
  created_at: Date;
}

const mapCustomer = (row: CustomerRow): Customer => ({
  id: row.id,
  phone: row.phone,
  name: row.name,
  passwordHash: row.password_hash,
  phoneVerifiedAt: row.phone_verified_at,
  createdAt: row.created_at,
});

const SELECT_CUSTOMER = `
  SELECT id, phone, name, password_hash, phone_verified_at, created_at
    FROM customers`;

export async function findCustomerByPhone(phone: string): Promise<Customer | null> {
  const { rows } = await pool.query<CustomerRow>(`${SELECT_CUSTOMER} WHERE phone = $1 LIMIT 1`, [phone]);
  const row = rows[0];
  return row ? mapCustomer(row) : null;
}

export async function findCustomerById(id: number): Promise<Customer | null> {
  const { rows } = await pool.query<CustomerRow>(`${SELECT_CUSTOMER} WHERE id = $1 LIMIT 1`, [id]);
  const row = rows[0];
  return row ? mapCustomer(row) : null;
}

export async function insertCustomer(input: {
  phone: string;
  name: string;
  passwordHash: string;
}): Promise<Customer> {
  const { rows } = await pool.query<CustomerRow>(
    `INSERT INTO customers (phone, name, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, phone, name, password_hash, phone_verified_at, created_at`,
    [input.phone, input.name, input.passwordHash],
  );
  return mapCustomer(rows[0]!);
}

export async function updateCustomerPasswordHash(id: number, passwordHash: string): Promise<void> {
  await pool.query(`UPDATE customers SET password_hash = $2, updated_at = now() WHERE id = $1`, [id, passwordHash]);
}

export interface CustomerOrderSummary {
  orderNumber: string;
  status: string;
  paymentStatus: string;
  totalPiastres: number;
  placedAt: Date;
  itemCount: number;
}

/**
 * What this account has bought.
 *
 * Orders placed before the account existed carry a null customer_id, so the phone
 * number on the order is the second key: a customer who checked out as a guest
 * with the number they later registered still sees that order. The OR is written
 * so the account id always wins when both could match.
 */
export async function listCustomerOrders(
  customerId: number,
  phoneLocal: string,
  limit = 50,
): Promise<CustomerOrderSummary[]> {
  const { rows } = await pool.query<{
    order_number: string;
    status: string;
    payment_status: string;
    total_piastres: number;
    placed_at: Date;
    item_count: number;
  }>(
    `SELECT o.order_number, o.status, o.payment_status, o.total_piastres, o.placed_at,
            (SELECT COUNT(*)::int FROM order_items oi WHERE oi.order_id = o.id) AS item_count
       FROM orders o
      WHERE o.customer_id = $1
         OR (o.customer_id IS NULL AND o.customer_phone = $2)
      ORDER BY o.placed_at DESC
      LIMIT $3`,
    [customerId, phoneLocal, limit],
  );

  return rows.map((row) => ({
    orderNumber: row.order_number,
    status: row.status,
    paymentStatus: row.payment_status,
    totalPiastres: row.total_piastres,
    placedAt: row.placed_at,
    itemCount: row.item_count,
  }));
}

/**
 * The buyer test behind the rating control: has this account got an order that
 * contains this product?
 *
 * Cancelled and returned orders do not count: the customer did not keep the thing.
 * The line matches the product through the variant when the variant still exists,
 * and through the slug snapshot on the order line when it does not, because a
 * product can be renamed or a variant deleted without rewriting order history.
 */
export async function hasBoughtProduct(input: {
  customerId: number;
  phoneLocal: string;
  productId: number;
  productSlug: string;
}): Promise<boolean> {
  const { rows } = await pool.query(
    `SELECT 1
       FROM orders o
       JOIN order_items oi ON oi.order_id = o.id
       LEFT JOIN product_variants v ON v.id = oi.variant_id
      WHERE o.status IN ('pending', 'confirmed', 'shipped', 'delivered')
        AND (o.customer_id = $1 OR (o.customer_id IS NULL AND o.customer_phone = $2))
        AND (v.product_id = $3 OR oi.product_slug = $4)
      LIMIT 1`,
    [input.customerId, input.phoneLocal, input.productId, input.productSlug],
  );
  return rows.length > 0;
}
