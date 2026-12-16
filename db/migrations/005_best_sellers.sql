-- Best sellers is a query over orders, not a column to maintain: the index is
-- what makes it cheap. Orders are filtered by status, so that pair is indexed
-- together; the join back to the product goes through the slug stored on the line.
CREATE INDEX IF NOT EXISTS orders_status_placed_idx ON orders (status, placed_at DESC);
CREATE INDEX IF NOT EXISTS order_items_product_slug_idx ON order_items (product_slug);
