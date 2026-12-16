-- A wish list belongs to a browser session, the same owner as the cart: a
-- customer can save something without registering, and the list survives a
-- reload because the rows live here rather than in the page.
CREATE TABLE wishlist_items (
  id         SERIAL PRIMARY KEY,
  session_id TEXT NOT NULL,
  product_id INTEGER NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (session_id, product_id)
);

CREATE INDEX wishlist_items_session_idx ON wishlist_items (session_id, created_at DESC);
