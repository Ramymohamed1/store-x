import { pool } from '../db/pool.js';
import { createReview, hasReviewedProduct } from '../models/review.model.js';
import { hasBoughtProduct } from '../models/customer.model.js';
import { fromE164 } from '../lib/phone.js';

export type ReviewOutcome =
  | { ok: true; id: number }
  | { ok: false; reason: 'unknown-product' | 'not-a-buyer' | 'already-reviewed' };

/**
 * The rule the shop asked for: a product can be rated by someone who bought it,
 * once, and the rating still goes through moderation before anyone sees it.
 *
 * The check is here rather than in the template for the same reason every other
 * permission in this app is: hiding a form protects nothing, and the POST is
 * reachable whether the page rendered a star or not.
 */
export async function submitBuyerReview(input: {
  customerId: number;
  customerPhone: string;
  customerName: string;
  productId: number;
  rating: number;
  body: string;
}): Promise<ReviewOutcome> {
  const product = await pool.query<{ slug: string }>(
    `SELECT slug FROM products WHERE id = $1 AND is_active`,
    [input.productId],
  );
  const slug = product.rows[0]?.slug;
  if (!slug) return { ok: false, reason: 'unknown-product' };

  const bought = await hasBoughtProduct({
    customerId: input.customerId,
    phoneLocal: fromE164(input.customerPhone) ?? '',
    productId: input.productId,
    productSlug: slug,
  });
  if (!bought) return { ok: false, reason: 'not-a-buyer' };

  if (await hasReviewedProduct(input.customerId, input.productId)) {
    return { ok: false, reason: 'already-reviewed' };
  }

  const id = await createReview({
    productId: input.productId,
    customerId: input.customerId,
    authorName: input.customerName,
    rating: input.rating,
    body: input.body,
    verifiedPurchase: true,
  });
  return { ok: true, id };
}
