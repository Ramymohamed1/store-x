-- The gateway's own order id, stored when the payment session is created. The
-- callback is resolved from this and not from merchant_order_id, which the HMAC
-- does not cover: without it a signed callback for one order could be replayed
-- with another order's number and mark that one paid.
ALTER TABLE orders ADD COLUMN paymob_order_id TEXT;
CREATE UNIQUE INDEX orders_paymob_order_idx ON orders (paymob_order_id) WHERE paymob_order_id IS NOT NULL;
