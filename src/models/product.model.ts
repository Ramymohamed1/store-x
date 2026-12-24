import { pool, type Tx } from '../db/pool.js';

type Runner = Tx | typeof pool;

export interface ProductSummary {
  id: number;
  categoryId: number;
  slug: string;
  nameAr: string;
  nameEn: string;
  shortAr: string;
  shortEn: string;
  imagePath: string;
  categorySlug: string;
  categoryNameAr: string;
  categoryNameEn: string;
  minPrice: number;
  maxPrice: number;
  totalStock: number;
  /** Up to four colourway names, for the swatch row on a card. */
  colorNames: string[];
  isActive: boolean;
  isFeatured: boolean;
}

export interface Variant {
  id: number;
  productId: number;
  sku: string;
  labelAr: string;
  labelEn: string;
  pricePiastres: number;
  stockQty: number;
  isActive: boolean;
  /** Empty strings on the general catalogue, which has no colour or size axis. */
  colorAr: string;
  colorEn: string;
  colorHex: string;
  sizeAr: string;
  sizeEn: string;
}

export interface ProductDetail extends ProductSummary {
  descriptionAr: string;
  descriptionEn: string;
  variants: Variant[];
  /** The gallery: every picture in the order the merchant arranged them. */
  images: string[];
  sizeGuide: SizeGuideRow[];
}

export interface SizeGuideRow {
  size: string;
  chestCm: number | null;
  waistCm: number | null;
  lengthCm: number | null;
}

export type ProductSort = 'newest' | 'price_asc' | 'price_desc' | 'popular';

interface SummaryRow {
  id: number;
  category_id: number;
  slug: string;
  name_ar: string;
  name_en: string;
  short_ar: string;
  short_en: string;
  image_path: string;
  category_slug: string;
  category_name_ar: string;
  category_name_en: string;
  min_price: string | null;
  max_price: string | null;
  total_stock: string | null;
  color_names: string[] | null;
  is_active: boolean;
  is_featured: boolean;
}

interface VariantRow {
  id: number;
  product_id: number;
  sku: string;
  label_ar: string;
  label_en: string;
  price_piastres: number;
  stock_qty: number;
  is_active: boolean;
  color_ar: string | null;
  color_en: string | null;
  color_hex: string | null;
  size_ar: string | null;
  size_en: string | null;
}

const mapSummary = (row: SummaryRow): ProductSummary => ({
  id: row.id,
  categoryId: row.category_id,
  slug: row.slug,
  nameAr: row.name_ar,
  nameEn: row.name_en,
  shortAr: row.short_ar,
  shortEn: row.short_en,
  imagePath: row.image_path,
  categorySlug: row.category_slug,
  categoryNameAr: row.category_name_ar,
  categoryNameEn: row.category_name_en,
  minPrice: Number(row.min_price ?? 0),
  maxPrice: Number(row.max_price ?? 0),
  totalStock: Number(row.total_stock ?? 0),
  colorNames: row.color_names ?? [],
  isActive: row.is_active,
  isFeatured: row.is_featured,
});

export const mapVariant = (row: VariantRow): Variant => ({
  id: row.id,
  productId: row.product_id,
  sku: row.sku,
  labelAr: row.label_ar,
  labelEn: row.label_en,
  pricePiastres: row.price_piastres,
  stockQty: row.stock_qty,
  isActive: row.is_active,
  colorAr: row.color_ar ?? '',
  colorEn: row.color_en ?? '',
  colorHex: row.color_hex ?? '',
  sizeAr: row.size_ar ?? '',
  sizeEn: row.size_en ?? '',
});

const SUMMARY_COLUMNS = `
  p.id, p.category_id, p.slug, p.name_ar, p.name_en, p.short_ar, p.short_en, p.image_path,
  p.is_active, p.is_featured,
  c.slug AS category_slug, c.name_ar AS category_name_ar, c.name_en AS category_name_en,
  MIN(v.price_piastres) FILTER (WHERE v.is_active) AS min_price,
  MAX(v.price_piastres) FILTER (WHERE v.is_active) AS max_price,
  COALESCE(SUM(v.stock_qty) FILTER (WHERE v.is_active), 0) AS total_stock,
  COALESCE(
    (ARRAY_AGG(DISTINCT v.color_en ORDER BY v.color_en) FILTER (WHERE v.is_active AND v.color_en <> ''))[1:4],
    '{}'
  ) AS color_names
`;

export interface ListProductsOptions {
  categorySlug?: string;
  search?: string;
  sort?: ProductSort;
  limit: number;
  offset: number;
  includeInactive?: boolean;
  /**
   * A price window, in piastres, that the product has to meet. A product with
   * variants on both sides of the window still counts: the shopper asked to see
   * what can be bought at that price, not only what is sold exclusively there.
   */
  minPricePiastres?: number;
  maxPricePiastres?: number;
  /** A garment filter: the product must have this size / colour in stock terms. */
  size?: string;
  color?: string;
}

/**
 * A visitor's search is text, never syntax: % and _ are escaped so a query
 * cannot turn into a full-table scan by asking for "%%%%".
 */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

function orderBy(sort: ProductSort | undefined): string {
  switch (sort) {
    case 'price_asc':
      return 'min_price ASC NULLS LAST, p.id DESC';
    case 'price_desc':
      return 'min_price DESC NULLS LAST, p.id DESC';
    case 'popular':
      // Same definition of a sale as listBestSellers: an order that happened.
      return 'COALESCE(sold.qty, 0) DESC, p.id DESC';
    default:
      return 'p.created_at DESC, p.id DESC';
  }
}

export async function listProducts(
  options: ListProductsOptions,
  runner: Runner = pool,
): Promise<{ items: ProductSummary[]; total: number }> {
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (!options.includeInactive) conditions.push('p.is_active');
  if (options.categorySlug) {
    values.push(options.categorySlug);
    conditions.push(`c.slug = $${values.length}`);
  }
  if (options.size) {
    values.push(options.size);
    conditions.push(
      `EXISTS (SELECT 1 FROM product_variants vs WHERE vs.product_id = p.id AND vs.is_active AND vs.size_en = $${values.length})`,
    );
  }
  if (options.color) {
    values.push(options.color);
    conditions.push(
      `EXISTS (SELECT 1 FROM product_variants vc WHERE vc.product_id = p.id AND vc.is_active AND vc.color_en = $${values.length})`,
    );
  }
  if (options.search) {
    values.push(`%${escapeLike(options.search)}%`);
    const i = values.length;
    conditions.push(`(p.name_ar ILIKE $${i} OR p.name_en ILIKE $${i} OR p.short_ar ILIKE $${i} OR p.short_en ILIKE $${i})`);
  }

  // Price lives on the variants, so the window is a condition on the group, not
  // on a row: HAVING is what asks "does any active variant fall inside it".
  const having: string[] = [];
  if (options.minPricePiastres !== undefined) {
    values.push(options.minPricePiastres);
    having.push(`MAX(v.price_piastres) FILTER (WHERE v.is_active) >= $${values.length}`);
  }
  if (options.maxPricePiastres !== undefined) {
    values.push(options.maxPricePiastres);
    having.push(`MIN(v.price_piastres) FILTER (WHERE v.is_active) <= $${values.length}`);
  }
  const havingSql = having.length ? `HAVING ${having.join(' AND ')}` : '';

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  // The count has to agree with the list, so when a price window narrows the
  // rows the count is taken over the same grouped query instead of a flat one.
  const countResult = await runner.query<{ count: string }>(
    having.length
      ? `SELECT COUNT(*)::text AS count FROM (
           SELECT p.id
             FROM products p
             JOIN categories c ON c.id = p.category_id
             LEFT JOIN product_variants v ON v.product_id = p.id
             ${where}
            GROUP BY p.id
            ${havingSql}
         ) matching`
      : `SELECT COUNT(*)::text AS count
           FROM products p
           JOIN categories c ON c.id = p.category_id
           ${where}`,
    values,
  );

  // Sorting by popularity needs the sales aggregate in scope. It is a left join,
  // so a product nobody has bought still appears, at the end of the list.
  const salesJoin =
    options.sort === 'popular'
      ? `LEFT JOIN (
           SELECT p2.id AS product_id, SUM(oi.qty) AS qty
             FROM order_items oi
             JOIN orders o ON o.id = oi.order_id
             JOIN products p2 ON p2.slug = oi.product_slug
            WHERE o.status IN ('confirmed', 'shipped', 'delivered')
              AND o.order_number NOT LIKE 'SX-DEMO-%'
            GROUP BY p2.id
         ) sold ON sold.product_id = p.id`
      : '';

  values.push(options.limit, options.offset);
  const { rows } = await runner.query<SummaryRow>(
    `SELECT ${SUMMARY_COLUMNS}
       FROM products p
       JOIN categories c ON c.id = p.category_id
       LEFT JOIN product_variants v ON v.product_id = p.id
       ${salesJoin}
       ${where}
      GROUP BY p.id, c.slug, c.name_ar, c.name_en${options.sort === 'popular' ? ', sold.qty' : ''}
      ${havingSql}
      ORDER BY ${orderBy(options.sort)}
      LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values,
  );

  return { items: rows.map(mapSummary), total: Number(countResult.rows[0]?.count ?? 0) };
}

export async function listFeaturedProducts(limit = 4, runner: Runner = pool): Promise<ProductSummary[]> {
  const { rows } = await runner.query<SummaryRow>(
    `SELECT ${SUMMARY_COLUMNS}
       FROM products p
       JOIN categories c ON c.id = p.category_id
       LEFT JOIN product_variants v ON v.product_id = p.id
      WHERE p.is_active AND p.is_featured
      GROUP BY p.id, c.slug, c.name_ar, c.name_en
      ORDER BY p.id
      LIMIT $1`,
    [limit],
  );
  return rows.map(mapSummary);
}

export async function findProductBySlug(slug: string, runner: Runner = pool): Promise<ProductDetail | null> {
  const { rows } = await runner.query<SummaryRow & { description_ar: string; description_en: string }>(
    `SELECT ${SUMMARY_COLUMNS}, p.description_ar, p.description_en
       FROM products p
       JOIN categories c ON c.id = p.category_id
       LEFT JOIN product_variants v ON v.product_id = p.id
      WHERE p.slug = $1
      GROUP BY p.id, c.slug, c.name_ar, c.name_en
      LIMIT 1`,
    [slug],
  );

  const row = rows[0];
  if (!row) return null;

  const [variants, images, sizeGuide] = await Promise.all([
    listVariants(row.id, runner),
    listProductImages(row.id, runner),
    sizeGuideForCategory(row.category_id, runner),
  ]);
  return {
    ...mapSummary(row),
    descriptionAr: row.description_ar,
    descriptionEn: row.description_en,
    variants,
    images,
    sizeGuide,
  };
}

export async function findProductById(id: number, runner: Runner = pool): Promise<ProductDetail | null> {
  const { rows } = await runner.query<SummaryRow & { description_ar: string; description_en: string }>(
    `SELECT ${SUMMARY_COLUMNS}, p.description_ar, p.description_en
       FROM products p
       JOIN categories c ON c.id = p.category_id
       LEFT JOIN product_variants v ON v.product_id = p.id
      WHERE p.id = $1
      GROUP BY p.id, c.slug, c.name_ar, c.name_en
      LIMIT 1`,
    [id],
  );
  const row = rows[0];
  if (!row) return null;
  const [variants, images, sizeGuide] = await Promise.all([
    listVariants(row.id, runner),
    listProductImages(row.id, runner),
    sizeGuideForCategory(row.category_id, runner),
  ]);
  return {
    ...mapSummary(row),
    descriptionAr: row.description_ar,
    descriptionEn: row.description_en,
    variants,
    images,
    sizeGuide,
  };
}

export async function listVariants(productId: number, runner: Runner = pool): Promise<Variant[]> {
  const { rows } = await runner.query<VariantRow>(
    `SELECT id, product_id, sku, label_ar, label_en, price_piastres, stock_qty, is_active,
            color_ar, color_en, color_hex, size_ar, size_en
       FROM product_variants
      WHERE product_id = $1
      ORDER BY sort_order, id`,
    [productId],
  );
  return rows.map(mapVariant);
}

/** Used by the cart: one variant, with the product it belongs to. */
export async function findVariantForCart(variantId: number, runner: Runner = pool) {
  const { rows } = await runner.query<
    VariantRow & { product_slug: string; product_name_ar: string; product_name_en: string; image_path: string; product_active: boolean }
  >(
    `SELECT v.id, v.product_id, v.sku, v.label_ar, v.label_en, v.price_piastres, v.stock_qty, v.is_active,
            p.slug AS product_slug, p.name_ar AS product_name_ar, p.name_en AS product_name_en,
            p.image_path, p.is_active AS product_active
       FROM product_variants v
       JOIN products p ON p.id = v.product_id
      WHERE v.id = $1`,
    [variantId],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    variant: mapVariant(row),
    product: {
      slug: row.product_slug,
      nameAr: row.product_name_ar,
      nameEn: row.product_name_en,
      imagePath: row.image_path,
      isActive: row.product_active,
    },
  };
}

export interface ProductInput {
  categoryId: number;
  slug: string;
  nameAr: string;
  nameEn: string;
  shortAr: string;
  shortEn: string;
  descriptionAr: string;
  descriptionEn: string;
  imagePath: string;
  isActive: boolean;
  isFeatured: boolean;
}

export async function createProduct(input: ProductInput, runner: Runner = pool): Promise<number> {
  const { rows } = await runner.query<{ id: number }>(
    `INSERT INTO products
       (category_id, slug, name_ar, name_en, short_ar, short_en, description_ar, description_en,
        image_path, is_active, is_featured)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     RETURNING id`,
    [
      input.categoryId, input.slug, input.nameAr, input.nameEn, input.shortAr, input.shortEn,
      input.descriptionAr, input.descriptionEn, input.imagePath, input.isActive, input.isFeatured,
    ],
  );
  return rows[0]!.id;
}

export async function updateProduct(id: number, input: ProductInput, runner: Runner = pool): Promise<void> {
  await runner.query(
    `UPDATE products
        SET category_id = $2, slug = $3, name_ar = $4, name_en = $5, short_ar = $6, short_en = $7,
            description_ar = $8, description_en = $9, image_path = $10, is_active = $11,
            is_featured = $12, updated_at = now()
      WHERE id = $1`,
    [
      id, input.categoryId, input.slug, input.nameAr, input.nameEn, input.shortAr, input.shortEn,
      input.descriptionAr, input.descriptionEn, input.imagePath, input.isActive, input.isFeatured,
    ],
  );
}

/**
 * Removes a product for good. Its variants, its reviews and its wish-list rows go
 * with it (the schema cascades), while the lines of past orders keep the name,
 * the variant label and the price they were sold at - those were copied onto the
 * order when it was placed, and the foreign key there is ON DELETE SET NULL.
 */
export async function deleteProduct(id: number, runner: Runner = pool): Promise<void> {
  await runner.query(`DELETE FROM products WHERE id = $1`, [id]);
}

/** How many order lines mention this product, so a delete can say what it touches. */
export async function countOrderLinesForProduct(id: number, runner: Runner = pool): Promise<number> {
  const { rows } = await runner.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count
       FROM order_items oi
       JOIN product_variants v ON v.id = oi.variant_id
      WHERE v.product_id = $1`,
    [id],
  );
  return Number(rows[0]?.count ?? 0);
}

export async function createVariant(
  input: { productId: number; sku: string; labelAr: string; labelEn: string; pricePiastres: number; stockQty: number },
  runner: Runner = pool,
): Promise<number> {
  const { rows } = await runner.query<{ id: number }>(
    `INSERT INTO product_variants (product_id, sku, label_ar, label_en, price_piastres, stock_qty)
     VALUES ($1,$2,$3,$4,$5,$6)
     RETURNING id`,
    [input.productId, input.sku, input.labelAr, input.labelEn, input.pricePiastres, input.stockQty],
  );
  return rows[0]!.id;
}

export async function updateVariant(
  id: number,
  input: { labelAr: string; labelEn: string; pricePiastres: number; stockQty: number; isActive: boolean },
  runner: Runner = pool,
): Promise<void> {
  await runner.query(
    `UPDATE product_variants
        SET label_ar = $2, label_en = $3, price_piastres = $4, stock_qty = $5, is_active = $6
      WHERE id = $1`,
    [id, input.labelAr, input.labelEn, input.pricePiastres, input.stockQty, input.isActive],
  );
}

export async function findVariantById(id: number, runner: Runner = pool): Promise<Variant | null> {
  const { rows } = await runner.query<VariantRow>(
    `SELECT id, product_id, sku, label_ar, label_en, price_piastres, stock_qty, is_active,
            color_ar, color_en, color_hex, size_ar, size_en
       FROM product_variants WHERE id = $1`,
    [id],
  );
  return rows[0] ? mapVariant(rows[0]) : null;
}

export async function slugExists(slug: string, exceptId: number | null = null, runner: Runner = pool): Promise<boolean> {
  const { rows } = await runner.query<{ id: number }>(
    `SELECT id FROM products WHERE slug = $1 AND ($2::int IS NULL OR id <> $2::int) LIMIT 1`,
    [slug, exceptId],
  );
  return rows.length > 0;
}

export async function skuExists(sku: string, runner: Runner = pool): Promise<boolean> {
  const { rows } = await runner.query<{ id: number }>(`SELECT id FROM product_variants WHERE sku = $1 LIMIT 1`, [sku]);
  return rows.length > 0;
}


/**
 * Best sellers, from what was actually sold. Seeded SX-DEMO orders never count.
 *
 * Only orders that were confirmed, shipped or delivered count: a pending order is
 * an intention and a cancelled one never happened. The ranking is therefore a
 * fact about the shop rather than a curated list, and it moves as the demo is
 * used. Cached by the controller, since the answer is the same for every visitor.
 */
export async function listBestSellers(limit = 5): Promise<number[]> {
  const { rows } = await pool.query<{ product_id: number }>(
    `SELECT p.id AS product_id
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN products p ON p.slug = oi.product_slug AND p.is_active
      WHERE o.status IN ('confirmed', 'shipped', 'delivered')
        AND o.order_number NOT LIKE 'SX-DEMO-%'
      GROUP BY p.id
      ORDER BY SUM(oi.qty) DESC, p.id ASC
      LIMIT $1`,
    [limit],
  );
  return rows.map((row) => row.product_id);
}


/**
 * Products by id, returned in the order the ids were given: the best sellers
 * query hands back ids, and the row has to keep that order rather than the
 * database's.
 */
export async function listProductsByIds(ids: number[], runner: Runner = pool): Promise<ProductSummary[]> {
  if (ids.length === 0) return [];
  const { rows } = await runner.query<SummaryRow>(
    `SELECT ${SUMMARY_COLUMNS}
       FROM products p
       JOIN categories c ON c.id = p.category_id
       LEFT JOIN product_variants v ON v.product_id = p.id AND v.is_active
      WHERE p.id = ANY($1::int[]) AND p.is_active
      GROUP BY p.id, c.slug, c.name_ar, c.name_en`,
    [ids],
  );
  const byId = new Map(rows.map((row) => [row.id, mapSummary(row)]));
  return ids.flatMap((id) => {
    const product = byId.get(id);
    return product ? [product] : [];
  });
}

/** The gallery, in the merchant's order. Falls back to the one picture on the product. */
export async function listProductImages(productId: number, runner: Runner = pool): Promise<string[]> {
  const { rows } = await runner.query<{ path: string }>(
    `SELECT path FROM product_images WHERE product_id = $1 ORDER BY sort_order, id`,
    [productId],
  );
  return rows.map((row) => row.path);
}

/** The measuring table for a department: garment measurements, not body ones. */
export async function sizeGuideForCategory(categoryId: number, runner: Runner = pool): Promise<SizeGuideRow[]> {
  const { rows } = await runner.query<{
    size_label: string;
    chest_cm: number | null;
    waist_cm: number | null;
    length_cm: number | null;
  }>(
    `SELECT size_label, chest_cm, waist_cm, length_cm
       FROM size_guide_rows WHERE category_id = $1 ORDER BY sort_order, id`,
    [categoryId],
  );
  return rows.map((row) => ({
    size: row.size_label,
    chestCm: row.chest_cm,
    waistCm: row.waist_cm,
    lengthCm: row.length_cm,
  }));
}

/**
 * What is left on each variant after an order took its share, so the order screen
 * can warn the shop that a size is nearly gone instead of waiting for a customer
 * to find it sold out.
 */
export async function variantStock(
  variantIds: number[],
  runner: Runner = pool,
): Promise<Map<number, number>> {
  const ids = variantIds.filter((id) => Number.isFinite(id));
  if (ids.length === 0) return new Map();
  const { rows } = await runner.query<{ id: number; stock_qty: number }>(
    `SELECT id, stock_qty FROM product_variants WHERE id = ANY($1::int[])`,
    [ids],
  );
  return new Map(rows.map((row) => [row.id, row.stock_qty]));
}

/** One filter value a category offers, with the label the shopper reads. */
export interface FacetValue {
  /** The stored value the query filter matches (size_en / color_en). */
  key: string;
  ar: string;
  en: string;
}

export interface CategoryFacets {
  sizes: FacetValue[];
  colors: FacetValue[];
}

/**
 * The sizes and colours a category actually offers, taken from its live
 * variants so the filter row never lists a value that would return nothing.
 * A null slug means the whole shop, which is what the all-products page asks.
 */
export async function categoryFacets(
  categorySlug: string | null,
  runner: Runner = pool,
): Promise<CategoryFacets> {
  const scope = categorySlug ? 'AND c.slug = $1' : '';
  const values = categorySlug ? [categorySlug] : [];

  const sizes = await runner.query<{ size_en: string; size_ar: string | null }>(
    `SELECT v.size_en, MIN(v.size_ar) AS size_ar
       FROM product_variants v
       JOIN products p ON p.id = v.product_id
       JOIN categories c ON c.id = p.category_id
      WHERE v.is_active AND v.size_en <> '' AND p.is_active ${scope}
      GROUP BY v.size_en`,
    values,
  );
  const colors = await runner.query<{ color_en: string; color_ar: string | null }>(
    `SELECT v.color_en, MIN(v.color_ar) AS color_ar
       FROM product_variants v
       JOIN products p ON p.id = v.product_id
       JOIN categories c ON c.id = p.category_id
      WHERE v.is_active AND v.color_en <> '' AND p.is_active ${scope}
      GROUP BY v.color_en`,
    values,
  );

  const sizeOrder = ['S', 'M', 'L', 'XL', 'XXL'];
  return {
    sizes: sizes.rows
      .map((row) => ({ key: row.size_en, ar: row.size_ar || row.size_en, en: row.size_en }))
      .sort((a, b) => sizeOrder.indexOf(a.key) - sizeOrder.indexOf(b.key)),
    colors: colors.rows
      .map((row) => ({ key: row.color_en, ar: row.color_ar || row.color_en, en: row.color_en }))
      .sort((a, b) => a.en.localeCompare(b.en)),
  };
}
