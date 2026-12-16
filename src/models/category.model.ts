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
