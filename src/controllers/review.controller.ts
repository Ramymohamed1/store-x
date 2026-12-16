import type { Request, Response } from 'express';
import { submitBuyerReview } from '../services/review.service.js';
import { buyerReviewSchema } from '../validators/review.validator.js';
import { setFlash } from '../middleware/flash.js';
import { safeRedirectPath } from '../lib/async-handler.js';

/**
 * A rating is written by a signed-in customer who bought the product, and it lands
 * in the moderation queue. Nothing appears on the shop until an admin approves it,
 * so a visitor still cannot put anything on the page by posting a form.
 */
export async function submitReview(req: Request, res: Response): Promise<void> {
  const fallback = safeRedirectPath(req.body.redirect, '/');
  const customer = req.session.customer;

  if (!customer) {
    setFlash(req, { type: 'error', text: res.locals.t('review.signInToReview') });
    res.redirect(`/account/login?redirect=${encodeURIComponent(fallback)}`);
    return;
  }

  const parsed = buyerReviewSchema.safeParse(req.body);
  if (!parsed.success) {
    setFlash(req, { type: 'error', text: res.locals.t(parsed.error.issues[0]?.message ?? 'validation.required') });
    res.redirect(fallback);
    return;
  }

  const outcome = await submitBuyerReview({
    customerId: customer.id,
    customerPhone: customer.phone,
    customerName: customer.name,
    productId: parsed.data.productId,
    rating: parsed.data.rating,
    body: parsed.data.body,
  });

  if (!outcome.ok) {
    const key =
      outcome.reason === 'not-a-buyer'
        ? 'review.buyersOnly'
        : outcome.reason === 'already-reviewed'
          ? 'review.alreadyReviewed'
          : 'product.notFound';
    setFlash(req, { type: 'error', text: res.locals.t(key) });
    res.redirect(fallback);
    return;
  }

  setFlash(req, { type: 'success', text: res.locals.t('review.thanks') });
  res.redirect(fallback);
}
