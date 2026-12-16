import type { Request, Response } from 'express';

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).render('errors/404', { title: res.locals.t('errors.404Title') });
}
