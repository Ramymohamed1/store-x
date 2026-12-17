-- Email for a customer account, and the tokens that let a forgotten password be
-- replaced.
--
-- The account has been phone and password since it was added. A password reset
-- needs somewhere to send a link, and a phone number cannot receive one, so an
-- address is collected here: optional, because an account without one still
-- works, and unique when present so two accounts cannot claim the same inbox.
--
-- The token is stored as a hash, never in the clear: the value that arrives in
-- the link is the only copy, and a database dump cannot be turned into working
-- reset links. One row per request, one use, one hour.

ALTER TABLE customers ADD COLUMN email TEXT;
CREATE UNIQUE INDEX customers_email_idx ON customers (lower(email)) WHERE email IS NOT NULL;

CREATE TABLE customer_password_resets (
  id          SERIAL PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers (id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX customer_password_resets_customer_idx
    ON customer_password_resets (customer_id, created_at DESC);
