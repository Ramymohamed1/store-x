-- Customer accounts.
--
-- The shop has had an admin login since the first version, but a buyer had no
-- account at all: the wish list hung off the browser session and a review could be
-- written by anyone who reached the page. This migration adds the missing owner.
--
-- The phone number is the identity, stored in E.164 (+20...) so the value is
-- unambiguous and portable. A password is the credential today. phone_verified_at
-- is here so an SMS code can be added later without rebuilding this table or the
-- sign-in flow: it stays null until a code is confirmed, and nothing else changes.

CREATE TABLE customers (
  id                SERIAL PRIMARY KEY,
  phone             TEXT NOT NULL UNIQUE,
  name              TEXT NOT NULL,
  password_hash     TEXT NOT NULL,
  phone_verified_at TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- E.164 for an Egyptian mobile: +20 and ten digits. The check is here as well as
  -- in the validator because this is the column every account lookup keys on.
  CONSTRAINT customers_phone_e164 CHECK (phone ~ '^\+20[0-9]{10}$')
);

CREATE INDEX customers_created_idx ON customers (created_at DESC);

-- An order placed while signed in belongs to the account. A guest order keeps a
-- null here and is still found by the phone number on the order, which is what
-- lets a customer see what they bought before the account existed.
ALTER TABLE orders ADD COLUMN customer_id INTEGER REFERENCES customers (id) ON DELETE SET NULL;
CREATE INDEX orders_customer_idx ON orders (customer_id, placed_at DESC);

-- The wish list gets an owner that outlives the browser. Rows created before
-- sign-in keep their session_id and are merged into the account at sign-in, so a
-- visitor can still save something without registering first.
ALTER TABLE wishlist_items ADD COLUMN customer_id INTEGER REFERENCES customers (id) ON DELETE CASCADE;
CREATE UNIQUE INDEX wishlist_items_customer_product_idx
    ON wishlist_items (customer_id, product_id) WHERE customer_id IS NOT NULL;
CREATE INDEX wishlist_items_customer_idx
    ON wishlist_items (customer_id, created_at DESC) WHERE customer_id IS NOT NULL;

-- A review now records who wrote it and whether that account had bought the
-- product. verified_purchase is false for rows written before accounts existed,
-- which is honest: nobody checked those.
ALTER TABLE product_reviews ADD COLUMN customer_id INTEGER REFERENCES customers (id) ON DELETE SET NULL;
ALTER TABLE product_reviews ADD COLUMN verified_purchase BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX product_reviews_customer_idx ON product_reviews (customer_id, product_id);
