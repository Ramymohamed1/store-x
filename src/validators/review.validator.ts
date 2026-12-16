import { z } from 'zod';

/**
 * Messages are translation keys, like every other validator here, so a form
 * error is written in the language of the page it appears on.
 */
export const reviewSchema = z.object({
  productId: z.coerce.number().int().positive(),
  authorName: z
    .string()
    .trim()
    .min(2, 'validation.nameShort')
    .max(60, 'validation.nameLong'),
  rating: z.coerce.number().int().min(1, 'validation.rating').max(5, 'validation.rating'),
  body: z
    .string()
    .trim()
    .min(12, 'validation.reviewShort')
    .max(1200, 'validation.reviewLong'),
  redirect: z.string().optional(),
});
