/**
 * Reviews, against a real database: a posted review is pending and invisible,
 * approving it makes it count towards the average, and the catalogue summary is
 * per product.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import {
  createReview,
  listApprovedReviews,
  moderateReview,
  ratingSummaries,
  ratingSummary,
} from '../src/models/review.model.js';

const run = process.env.DOKKAN_INTEGRATION === '1';
const stamp = Date.now().toString(36);

let categoryId = 0;
let productId = 0;

describe.skipIf(!run)('product reviews', () => {
  beforeAll(async () => {
    const category = await pool.query<{ id: number }>(
      `INSERT INTO categories (slug, name_ar, name_en) VALUES ($1, 'قسم', 'Category') RETURNING id`,
      [`review-category-${stamp}`],
    );
    categoryId = category.rows[0]!.id;

    const product = await pool.query<{ id: number }>(
      `INSERT INTO products (category_id, slug, name_ar, name_en, short_ar, short_en, image_path)
       VALUES ($1, $2, 'منتج', 'Product', '', '', '/img/products/placeholder.jpg') RETURNING id`,
      [categoryId, `review-product-${stamp}`],
    );
    productId = product.rows[0]!.id;
  });

  afterAll(async () => {
    await pool.query(`DELETE FROM product_reviews WHERE product_id = $1`, [productId]);
    await pool.query(`DELETE FROM products WHERE id = $1`, [productId]);
    await pool.query(`DELETE FROM categories WHERE id = $1`, [categoryId]);
    await pool.end();
  });

  it('holds a new review until it is approved, and counts it afterwards', async () => {
    const id = await createReview({ productId, authorName: 'سامي', rating: 4, body: 'المنتج كويس جداً ووصل بسرعة.' });

    expect(await listApprovedReviews(productId)).toHaveLength(0);
    expect(await ratingSummary(productId)).toEqual({ average: 0, count: 0, sampleCount: 0 });

    const moderated = await moderateReview(id, 'approved', 'test@store-x.test');
    expect(moderated).toBe(true);

    const approved = await listApprovedReviews(productId);
    expect(approved).toHaveLength(1);
    expect(approved[0]!.authorName).toBe('سامي');

    expect(await ratingSummary(productId)).toEqual({ average: 4, count: 1, sampleCount: 0 });
  });

  it('averages only approved reviews', async () => {
    await createReview({ productId, authorName: 'هدى', rating: 2, body: 'المقاس جه غلط والمحتاج استبدال.' });

    const summary = await ratingSummary(productId);
    expect(summary.count).toBe(1);
    expect(summary.average).toBe(4);
  });

  it('summarises a whole grid in one query', async () => {
    const summaries = await ratingSummaries([productId, 999999]);
    expect(summaries.get(productId)).toEqual({ average: 4, count: 1, sampleCount: 0 });
    expect(summaries.get(999999)).toBeUndefined();
  });

  it('refuses to moderate a review that does not exist', async () => {
    expect(await moderateReview(999999, 'approved', 'test@store-x.test')).toBe(false);
  });
});
