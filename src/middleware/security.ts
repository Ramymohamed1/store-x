import type { NextFunction, Request, Response } from 'express';

/**
 * The headers that matter for a server-rendered shop, without pulling in helmet.
 * The CSP is strict because the app ships no third-party scripts and no inline
 * JavaScript at all; if that ever changes, this is the line to revisit.
 */
export function securityHeaders(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'",
  );
  if (req.path.startsWith('/admin')) {
    res.setHeader('Cache-Control', 'no-store');
  }
  next();
}
