import { z } from 'zod';

/**
 * Messages are translation keys, like every other validator here, so a form
 * error is written in the language of the page it appears on.
 *
 * There is no author name field any more: a review is written by the account that
 * bought the product, and the name on it is the name on that account. Letting the
 * form supply it would mean a buyer could sign a review as someone else.
 */
export const buyerReviewSchema = z.object({
  productId: z.coerce.number().int().positive(),
  rating: z.coerce.number().int().min(1, 'validation.rating').max(5, 'validation.rating'),
  body: z
    .string()
    .trim()
    .min(12, 'validation.reviewShort')
    .max(1200, 'validation.reviewLong'),
  redirect: z.string().optional(),
});
