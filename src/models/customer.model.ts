import { pool } from '../db/pool.js';
import { escapeLike } from './product.model.js';

export interface Customer {
  id: number;
  /** E.164, e.g. +201012345678. */
  phone: string;
  name: string;
  /**
   * Optional, and the only place a reset link can be sent. An account without
   * one works exactly as before; it simply cannot be reset by email yet.
   */
  email: string | null;
  passwordHash: string;
  /** Null until an SMS code confirms the number. Nothing gates on it yet. */
  phoneVerifiedAt: Date | null;
  createdAt: Date;
  /** Bumped when the password changes, so older sessions stop being valid. */
  sessionEpoch: number;
}

interface CustomerRow {
  id: number;
  phone: string;
  name: string;
  email: string | null;
  password_hash: string;
  phone_verified_at: Date | null;
  created_at: Date;
  session_epoch: number;
}

const mapCustomer = (row: CustomerRow): Customer => ({
  id: row.id,
  phone: row.phone,
  name: row.name,
  email: row.email,
  passwordHash: row.password_hash,
  phoneVerifiedAt: row.phone_verified_at,
  createdAt: row.created_at,
  sessionEpoch: row.session_epoch,
});

const SELECT_CUSTOMER = `
  SELECT id, phone, name, email, password_hash, phone_verified_at, created_at, session_epoch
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

/** The account that owns an inbox, if any. Case does not matter to an email. */
export async function findCustomerByEmail(email: string): Promise<Customer | null> {
  const { rows } = await pool.query<CustomerRow>(
    `${SELECT_CUSTOMER} WHERE lower(email) = lower($1) LIMIT 1`,
    [email],
  );
  const row = rows[0];
  return row ? mapCustomer(row) : null;
}

export async function updateCustomerEmail(id: number, email: string | null): Promise<void> {
  await pool.query(`UPDATE customers SET email = $2, updated_at = now() WHERE id = $1`, [id, email]);
}

/**
 * Changes the password and ends every session opened with the old one: the epoch
 * moves, and a session that carries the old number is refused on its next
 * request. One statement, so a password cannot change without its sessions
 * ending.
 */
export async function updateCustomerPasswordHash(id: number, passwordHash: string): Promise<void> {
  await pool.query(
    `UPDATE customers
        SET password_hash = $2, session_epoch = session_epoch + 1, updated_at = now()
      WHERE id = $1`,
    [id, passwordHash],
  );
}

/** The account's current epoch, for a session that has to prove it is current. */
export async function customerSessionEpoch(id: number): Promise<number | null> {
  const { rows } = await pool.query<{ session_epoch: number }>(
    `SELECT session_epoch FROM customers WHERE id = $1`,
    [id],
  );
  return rows[0]?.session_epoch ?? null;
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

export interface CustomerSummary {
  id: number;
  phone: string;
  name: string;
  createdAt: Date;
  /** Orders that were not cancelled: the ones the shop actually served. */
  orderCount: number;
  /** Money taken from orders confirmed or further along, in piastres. */
  spentPiastres: number;
  lastOrderAt: Date | null;
}

interface CustomerSummaryRow {
  id: number;
  phone: string;
  name: string;
  created_at: Date;
  order_count: string;
  spent_piastres: string;
  last_order_at: Date | null;
}

export interface ListCustomersOptions {
  search?: string;
  limit: number;
  offset: number;
}

/**
 * The customer book, for the back office. A phone number is the account here, so
 * the search takes it in whichever shape it was typed: "0101..." and
 * "+20101..." are the same person, and comparing digits only is what makes that
 * true without asking the admin to know the storage format.
 */
export async function listCustomers(
  options: ListCustomersOptions,
): Promise<{ items: CustomerSummary[]; total: number }> {
  const conditions: string[] = [];
  const values: unknown[] = [];

  const search = options.search?.trim();
  if (search) {
    values.push(`%${escapeLike(search)}%`);
    const like = values.length;
    values.push(search.replace(/\D/g, ''));
    const digits = values.length;
    conditions.push(
      `(c.name ILIKE $${like} OR c.phone ILIKE $${like}
        OR ($${digits} <> '' AND regexp_replace(c.phone, '\\D', '', 'g') LIKE '%' || $${digits} || '%'))`,
    );
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const countResult = await pool.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM customers c ${where}`,
    values,
  );

  values.push(options.limit, options.offset);
  const { rows } = await pool.query<CustomerSummaryRow>(
    `SELECT c.id, c.phone, c.name, c.created_at,
            COUNT(o.id) FILTER (WHERE o.status <> 'cancelled')::text AS order_count,
            COALESCE(SUM(o.total_piastres) FILTER (WHERE o.status IN ('confirmed', 'shipped', 'delivered')), 0)::text
              AS spent_piastres,
            MAX(o.placed_at) AS last_order_at
       FROM customers c
       LEFT JOIN orders o ON o.customer_id = c.id
       ${where}
      GROUP BY c.id
      ORDER BY c.created_at DESC, c.id DESC
      LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values,
  );

  return {
    items: rows.map((row) => ({
      id: row.id,
      phone: row.phone,
      name: row.name,
      createdAt: row.created_at,
      orderCount: Number(row.order_count),
      spentPiastres: Number(row.spent_piastres),
      lastOrderAt: row.last_order_at,
    })),
    total: Number(countResult.rows[0]?.count ?? 0),
  };
}
