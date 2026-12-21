import type { NextFunction, Request, Response } from 'express';
import type { FlashMessage } from '../types/session.js';

/** Moves flash messages out of the session and into this render, then clears them. */
export function flashMessages(req: Request, res: Response, next: NextFunction): void {
  const messages: FlashMessage[] = req.session.flash ?? [];
  // Only write when there is something to clear. Assigning an empty array on every
  // request marked the session modified, which is what made express-session save a
  // row for a visitor who only read a page.
  if (messages.length > 0) req.session.flash = [];
  res.locals.flash = messages;
  next();
}

export function setFlash(req: Request, message: FlashMessage): void {
  const existing = req.session.flash ?? [];
  req.session.flash = [...existing, message];
}
