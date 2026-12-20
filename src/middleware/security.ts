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
  // The shop is served over HTTPS only, and stays there.
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  // Nothing on the shop asks for a camera, a microphone, a location or a payment
  // handler, so nothing is granted.
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader(
    'Content-Security-Policy',
    // frame-src is Paymob and nothing else: the card form is their iframe, and
    // without this line it cannot load the day cards are switched on.
    "default-src 'self'; img-src 'self' data: https://res.cloudinary.com; style-src 'self'; script-src 'self'; form-action 'self'; frame-src https://accept.paymob.com; frame-ancestors 'none'; base-uri 'self'",
  );
  next();
}
