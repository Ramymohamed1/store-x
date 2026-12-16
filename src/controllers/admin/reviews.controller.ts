import type { Request, Response } from 'express';
import { listReviewsByStatus, moderateReview, reviewCounts, type ReviewStatus } from '../../models/review.model.js';
import { setFlash } from '../../middleware/flash.js';

export async function reviewList(req: Request, res: Response): Promise<void> {
  const requested = typeof req.query.status === 'string' ? req.query.status : 'pending';
  const status: ReviewStatus | 'all' =
    requested === 'approved' || requested === 'rejected' || requested === 'all' ? requested : 'pending';

  const [reviews, counts] = await Promise.all([listReviewsByStatus(status), reviewCounts()]);

  res.render('admin/reviews/index', {
    title: res.locals.t('admin.reviews'),
    reviews,
    counts,
    status,
  });
}

export async function moderate(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const decision = req.body.decision === 'approve' ? 'approved' : req.body.decision === 'reject' ? 'rejected' : null;

  if (!Number.isFinite(id) || !decision) {
    setFlash(req, { type: 'error', text: res.locals.t('validation.required') });
    res.redirect('/admin/reviews');
    return;
  }

  const updated = await moderateReview(id, decision, req.session.admin?.email ?? 'admin');
  setFlash(req, {
    type: updated ? 'success' : 'error',
    text: res.locals.t(updated ? 'admin.reviewModerated' : 'validation.required'),
  });
  res.redirect(`/admin/reviews?status=${req.body.backTo === 'approved' ? 'approved' : 'pending'}`);
}
