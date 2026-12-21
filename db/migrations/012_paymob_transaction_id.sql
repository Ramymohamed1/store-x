-- The gateway's transaction id, kept apart from payment_reference.
--
-- payment_reference is the shop's general "what did this payment leave behind"
-- field: an InstaPay transfer number, a gateway reference, a cash receipt. Deduping
-- a callback needs a value that belongs to exactly one gateway transaction, so it
-- gets its own column and a unique index: the same transaction cannot settle two
-- orders, whatever a replay or a mistyped callback claims.
--
-- Nullable, because every order that predates card payments has none, and because a
-- card payment that never reached the gateway has none either.

ALTER TABLE orders ADD COLUMN paymob_transaction_id TEXT;

CREATE UNIQUE INDEX orders_paymob_transaction_idx
  ON orders (paymob_transaction_id)
  WHERE paymob_transaction_id IS NOT NULL;
