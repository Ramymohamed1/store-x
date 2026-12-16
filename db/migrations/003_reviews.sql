-- Reviews are written by anyone who can reach a product page, which on a public
-- demo means anyone at all. Nothing appears on the shop until it is approved, so
-- the default status is pending rather than approved.
CREATE TABLE product_reviews (
  id          SERIAL PRIMARY KEY,
  product_id  INTEGER NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  rating      SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  moderated_at TIMESTAMPTZ,
  moderated_by TEXT
);

CREATE INDEX product_reviews_product_idx ON product_reviews (product_id, status, created_at DESC);
CREATE INDEX product_reviews_status_idx ON product_reviews (status, created_at DESC);
