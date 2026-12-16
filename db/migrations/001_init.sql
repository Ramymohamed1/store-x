-- Store X initial schema.
-- Conventions used throughout:
--   * money is stored in piastres (EGP * 100) as integers, never floats
--   * names and descriptions carry both Arabic and English columns, so the
--     bilingual UI never needs a translation table lookup at render time
--   * orders snapshot what was bought; a product can be renamed or deleted later
--     without rewriting history

CREATE TABLE categories (
  id          SERIAL PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  name_ar     TEXT NOT NULL,
  name_en     TEXT NOT NULL,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE products (
  id                 SERIAL PRIMARY KEY,
  category_id        INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  slug               TEXT NOT NULL UNIQUE,
  name_ar            TEXT NOT NULL,
  name_en            TEXT NOT NULL,
  short_ar           TEXT NOT NULL DEFAULT '',
  short_en           TEXT NOT NULL DEFAULT '',
  description_ar     TEXT NOT NULL DEFAULT '',
  description_en     TEXT NOT NULL DEFAULT '',
  image_path         TEXT NOT NULL DEFAULT '/img/products/placeholder.svg',
  is_active          BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured        BOOLEAN NOT NULL DEFAULT FALSE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX products_category_idx ON products (category_id) WHERE is_active;

-- Price and stock live on the variant, not the product: "طقم 7 قطع" and "طقم 10 قطع"
-- are the same product page but different money and different shelf counts.
CREATE TABLE product_variants (
  id             SERIAL PRIMARY KEY,
  product_id     INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku            TEXT NOT NULL UNIQUE,
  label_ar       TEXT NOT NULL,
  label_en       TEXT NOT NULL,
  price_piastres INTEGER NOT NULL CHECK (price_piastres >= 0),
  stock_qty      INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  is_active      BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order     INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX product_variants_product_idx ON product_variants (product_id);

CREATE TABLE governorates (
  id                SERIAL PRIMARY KEY,
  slug              TEXT NOT NULL UNIQUE,
  name_ar           TEXT NOT NULL,
  name_en           TEXT NOT NULL,
  shipping_piastres INTEGER NOT NULL CHECK (shipping_piastres >= 0),
  cod_available     BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order        INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE carts (
  id         SERIAL PRIMARY KEY,
  session_id TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE cart_items (
  id         SERIAL PRIMARY KEY,
  cart_id    INTEGER NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  variant_id INTEGER NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  qty        INTEGER NOT NULL CHECK (qty > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (cart_id, variant_id)
);

CREATE TABLE orders (
  id                 SERIAL PRIMARY KEY,
  order_number       TEXT NOT NULL UNIQUE,
  customer_name      TEXT NOT NULL,
  customer_phone     TEXT NOT NULL,
  customer_email     TEXT,
  governorate_id     INTEGER NOT NULL REFERENCES governorates(id) ON DELETE RESTRICT,
  city               TEXT NOT NULL,
  address_line       TEXT NOT NULL,
  notes              TEXT NOT NULL DEFAULT '',
  payment_method     TEXT NOT NULL CHECK (payment_method IN ('cod', 'instapay')),
  payment_reference  TEXT NOT NULL DEFAULT '',
  -- COD means money is collected by the courier, so payment state is tracked
  -- separately from fulfilment state. An order can be shipped and still unpaid.
  payment_status     TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'paid', 'refunded')),
  status             TEXT NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled', 'returned')),
  subtotal_piastres  INTEGER NOT NULL CHECK (subtotal_piastres >= 0),
  shipping_piastres  INTEGER NOT NULL CHECK (shipping_piastres >= 0),
  total_piastres     INTEGER NOT NULL CHECK (total_piastres >= 0),
  placed_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX orders_status_idx ON orders (status);
CREATE INDEX orders_phone_idx ON orders (customer_phone);
CREATE INDEX orders_placed_at_idx ON orders (placed_at DESC);

CREATE TABLE order_items (
  id                SERIAL PRIMARY KEY,
  order_id          INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  variant_id        INTEGER REFERENCES product_variants(id) ON DELETE SET NULL,
  product_slug      TEXT NOT NULL,
  product_name_ar   TEXT NOT NULL,
  product_name_en   TEXT NOT NULL,
  variant_label_ar  TEXT NOT NULL,
  variant_label_en  TEXT NOT NULL,
  unit_price_piastres INTEGER NOT NULL CHECK (unit_price_piastres >= 0),
  qty               INTEGER NOT NULL CHECK (qty > 0),
  line_total_piastres INTEGER NOT NULL CHECK (line_total_piastres >= 0)
);

CREATE INDEX order_items_order_idx ON order_items (order_id);

-- Append-only trail. "Who moved this order, from what, to what, when."
CREATE TABLE order_events (
  id          SERIAL PRIMARY KEY,
  order_id    INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status   TEXT NOT NULL,
  actor       TEXT NOT NULL,
  note        TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX order_events_order_idx ON order_events (order_id, created_at);

CREATE TABLE admin_users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'staff')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The table connect-pg-simple expects. Created here so the schema is one file.
CREATE TABLE IF NOT EXISTS "session" (
  "sid"    VARCHAR NOT NULL COLLATE "default",
  "sess"   JSON NOT NULL,
  "expire" TIMESTAMP(6) NOT NULL,
  CONSTRAINT "session_pkey" PRIMARY KEY ("sid") NOT DEFERRABLE INITIALLY IMMEDIATE
);
CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire");
