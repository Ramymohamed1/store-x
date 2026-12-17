-- Discounts the shop hands out: a code, a rule, and a count of how often it has
-- been spent. The order keeps the code it used and the money it took off, so a
-- coupon can be renamed or retired later without rewriting history.

CREATE TABLE coupons (
  id                 SERIAL PRIMARY KEY,
  code               TEXT NOT NULL UNIQUE,
  kind               TEXT NOT NULL CHECK (kind IN ('percent', 'fixed')),
  -- percent: 1-100. fixed: piastres.
  value              INTEGER NOT NULL CHECK (value > 0),
  min_order_piastres INTEGER NOT NULL DEFAULT 0 CHECK (min_order_piastres >= 0),
  max_uses           INTEGER CHECK (max_uses IS NULL OR max_uses > 0),
  used_count         INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  starts_at          TIMESTAMPTZ,
  ends_at            TIMESTAMPTZ,
  is_active          BOOLEAN NOT NULL DEFAULT true,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX coupons_code_idx ON coupons (lower(code));

ALTER TABLE orders ADD COLUMN coupon_code TEXT;
ALTER TABLE orders ADD COLUMN discount_piastres INTEGER NOT NULL DEFAULT 0
  CHECK (discount_piastres >= 0);
