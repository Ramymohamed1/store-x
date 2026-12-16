import type { Request, Response } from 'express';
import { createReview } from '../models/review.model.js';
import { reviewSchema } from '../validators/review.validator.js';
import { setFlash } from '../middleware/flash.js';
import { safeRedirectPath } from '../lib/async-handler.js';

/**
 * A review arrives from the public page and lands in the moderation queue. It is
 * never shown until an admin approves it, so a demo visitor cannot put anything
 * on the shop by posting a form.
 */
export async function submitReview(req: Request, res: Response): Promise<void> {
  const parsed = reviewSchema.safeParse(req.body);
  const fallback = safeRedirectPath(req.body.redirect, '/');

  if (!parsed.success) {
    setFlash(req, { type: 'error', text: res.locals.t(parsed.error.issues[0]?.message ?? 'validation.required') });
    res.redirect(fallback);
    return;
  }

  await createReview({
    productId: parsed.data.productId,
    authorName: parsed.data.authorName,
    rating: parsed.data.rating,
    body: parsed.data.body,
  });

  setFlash(req, { type: 'success', text: res.locals.t('review.thanks') });
  res.redirect(fallback);
}
