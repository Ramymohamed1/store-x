import { pool } from '../db/pool.js';

export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface Review {
  id: number;
  productId: number;
  productSlug: string;
  productNameAr: string;
  productNameEn: string;
  authorName: string;
  rating: number;
  body: string;
  status: ReviewStatus;
  createdAt: Date;
}

export interface RatingSummary {
  average: number;
  count: number;
}

interface ReviewRow {
  id: number;
  product_id: number;
  product_slug: string;
  product_name_ar: string;
  product_name_en: string;
  author_name: string;
  rating: number;
  body: string;
  status: ReviewStatus;
  created_at: Date;
}

const mapReview = (row: ReviewRow): Review => ({
  id: row.id,
  productId: row.product_id,
  productSlug: row.product_slug,
  productNameAr: row.product_name_ar,
  productNameEn: row.product_name_en,
  authorName: row.author_name,
  rating: row.rating,
  body: row.body,
  status: row.status,
  createdAt: row.created_at,
});

const SELECT_REVIEW = `
  SELECT r.id, r.product_id, p.slug AS product_slug, p.name_ar AS product_name_ar,
         p.name_en AS product_name_en, r.author_name, r.rating, r.body, r.status, r.created_at
    FROM product_reviews r
    JOIN products p ON p.id = r.product_id`;

/** Approved reviews only: this is what a customer sees. */
export async function listApprovedReviews(productId: number): Promise<Review[]> {
  const { rows } = await pool.query<ReviewRow>(
    `${SELECT_REVIEW} WHERE r.product_id = $1 AND r.status = 'approved' ORDER BY r.created_at DESC`,
    [productId],
  );
  return rows.map(mapReview);
}

export async function ratingSummary(productId: number): Promise<RatingSummary> {
  const { rows } = await pool.query<{ average: string | null; count: string }>(
    `SELECT AVG(rating)::numeric(3,1)::text AS average, COUNT(*)::text AS count
       FROM product_reviews WHERE product_id = $1 AND status = 'approved'`,
    [productId],
  );
  const count = Number(rows[0]?.count ?? 0);
  return { average: count ? Number(rows[0]!.average) : 0, count };
}

/** One query for a whole grid, so the catalogue does not run a query per card. */
export async function ratingSummaries(productIds: number[]): Promise<Map<number, RatingSummary>> {
  if (productIds.length === 0) return new Map();
  const { rows } = await pool.query<{ product_id: number; average: string; count: string }>(
    `SELECT product_id, AVG(rating)::numeric(3,1)::text AS average, COUNT(*)::text AS count
       FROM product_reviews
      WHERE product_id = ANY($1::int[]) AND status = 'approved'
      GROUP BY product_id`,
    [productIds],
  );
  return new Map(rows.map((row) => [row.product_id, { average: Number(row.average), count: Number(row.count) }]));
}

export async function createReview(input: {
  productId: number;
  authorName: string;
  rating: number;
  body: string;
}): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO product_reviews (product_id, author_name, rating, body)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [input.productId, input.authorName, input.rating, input.body],
  );
  return rows[0]!.id;
}

export async function listReviewsByStatus(status: ReviewStatus | 'all'): Promise<Review[]> {
  const { rows } = await pool.query<ReviewRow>(
    status === 'all'
      ? `${SELECT_REVIEW} ORDER BY r.created_at DESC LIMIT 200`
      : `${SELECT_REVIEW} WHERE r.status = $1 ORDER BY r.created_at DESC LIMIT 200`,
    status === 'all' ? [] : [status],
  );
  return rows.map(mapReview);
}

export async function moderateReview(
  id: number,
  status: Exclude<ReviewStatus, 'pending'>,
  moderator: string,
): Promise<boolean> {
  const result = await pool.query(
    `UPDATE product_reviews SET status = $2, moderated_at = now(), moderated_by = $3 WHERE id = $1`,
    [id, status, moderator],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function reviewCounts(): Promise<Record<ReviewStatus, number>> {
  const { rows } = await pool.query<{ status: ReviewStatus; count: string }>(
    `SELECT status, COUNT(*)::text AS count FROM product_reviews GROUP BY status`,
  );
  const counts: Record<ReviewStatus, number> = { pending: 0, approved: 0, rejected: 0 };
  rows.forEach((row) => {
    counts[row.status] = Number(row.count);
  });
  return counts;
}
