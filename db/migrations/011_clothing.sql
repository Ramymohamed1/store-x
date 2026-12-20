-- A clothing catalogue needs three things the general catalogue never did:
-- colour and size as separate dimensions on the variant (a shopper picks a colour
-- and a size, and each combination has its own stock), a gallery per product, and
-- a size guide in centimetres.
--
-- The variant's single label stays: it is what the cart, the order line and the
-- admin table already render. Colour and size are the structured copy of the same
-- fact, so a filter can ask "every L" without parsing Arabic strings.

ALTER TABLE product_variants
  ADD COLUMN color_ar  TEXT NOT NULL DEFAULT '',
  ADD COLUMN color_en  TEXT NOT NULL DEFAULT '',
  ADD COLUMN color_hex TEXT NOT NULL DEFAULT '',
  ADD COLUMN size_ar   TEXT NOT NULL DEFAULT '',
  ADD COLUMN size_en   TEXT NOT NULL DEFAULT '';

CREATE INDEX product_variants_color_idx ON product_variants (color_en) WHERE color_en <> '';
CREATE INDEX product_variants_size_idx  ON product_variants (size_en)  WHERE size_en <> '';

CREATE TABLE product_images (
  id         SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  path       TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX product_images_product_idx ON product_images (product_id, sort_order);

-- One guide per category, shared by every product in it. Measurements are the
-- garment's own, not the body's: that is what a shopper can check with a tape.
CREATE TABLE size_guide_rows (
  id          SERIAL PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  size_label  TEXT NOT NULL,
  chest_cm    INTEGER,
  waist_cm    INTEGER,
  length_cm   INTEGER,
  sort_order  INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX size_guide_category_idx ON size_guide_rows (category_id, sort_order);
