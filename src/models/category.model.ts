import { pool, type Tx } from '../db/pool.js';

type Runner = Tx | typeof pool;

export interface Category {
  id: number;
  slug: string;
  nameAr: string;
  nameEn: string;
  sortOrder: number;
  productCount: number;
}

interface CategoryRow {
  id: number;
  slug: string;
  name_ar: string;
  name_en: string;
  sort_order: number;
  product_count: string;
}

const map = (row: CategoryRow): Category => ({
  id: row.id,
  slug: row.slug,
  nameAr: row.name_ar,
  nameEn: row.name_en,
  sortOrder: row.sort_order,
  productCount: Number(row.product_count ?? 0),
});

export async function listCategories(runner: Runner = pool): Promise<Category[]> {
  const { rows } = await runner.query<CategoryRow>(
    `SELECT c.id, c.slug, c.name_ar, c.name_en, c.sort_order,
            COUNT(p.id) FILTER (WHERE p.is_active) AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
      GROUP BY c.id
      ORDER BY c.sort_order, c.id`,
  );
  return rows.map(map);
}

export async function findCategoryBySlug(slug: string, runner: Runner = pool): Promise<Category | null> {
  const { rows } = await runner.query<CategoryRow>(
    `SELECT c.id, c.slug, c.name_ar, c.name_en, c.sort_order,
            COUNT(p.id) FILTER (WHERE p.is_active) AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
      WHERE c.slug = $1
      GROUP BY c.id`,
    [slug],
  );
  return rows[0] ? map(rows[0]) : null;
}

export async function findCategoryById(id: number, runner: Runner = pool): Promise<Category | null> {
  const { rows } = await runner.query<CategoryRow>(
    `SELECT c.id, c.slug, c.name_ar, c.name_en, c.sort_order, 0 AS product_count
       FROM categories c WHERE c.id = $1`,
    [id],
  );
  return rows[0] ? map(rows[0]) : null;
}

/** True when another category already owns this slug. */
export async function slugExists(slug: string, exceptId?: number, runner: Runner = pool): Promise<boolean> {
  const { rows } = await runner.query<{ id: number }>(
    `SELECT id FROM categories WHERE slug = $1 AND ($2::int IS NULL OR id <> $2)`,
    [slug, exceptId ?? null],
  );
  return rows.length > 0;
}

/**
 * How many products point at a category, active or not. A category that still
 * holds products is not deleted: the products would lose the shelf they sit on,
 * and a foreign key would refuse the delete anyway.
 */
export async function countCategoryProducts(id: number, runner: Runner = pool): Promise<number> {
  const { rows } = await runner.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM products WHERE category_id = $1`,
    [id],
  );
  return Number(rows[0]?.count ?? 0);
}

export interface CategoryInput {
  slug: string;
  nameAr: string;
  nameEn: string;
  sortOrder: number;
}

export async function createCategory(input: CategoryInput, runner: Runner = pool): Promise<number> {
  const { rows } = await runner.query<{ id: number }>(
    `INSERT INTO categories (slug, name_ar, name_en, sort_order)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [input.slug, input.nameAr, input.nameEn, input.sortOrder],
  );
  return rows[0]!.id;
}

export async function updateCategory(id: number, input: CategoryInput, runner: Runner = pool): Promise<void> {
  await runner.query(
    `UPDATE categories SET slug = $2, name_ar = $3, name_en = $4, sort_order = $5 WHERE id = $1`,
    [id, input.slug, input.nameAr, input.nameEn, input.sortOrder],
  );
}

export async function deleteCategory(id: number, runner: Runner = pool): Promise<void> {
  await runner.query(`DELETE FROM categories WHERE id = $1`, [id]);
}
