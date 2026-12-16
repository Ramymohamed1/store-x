import type { NextFunction, Request, Response } from 'express';
import type { FlashMessage } from '../types/session.js';

/** Moves flash messages out of the session and into this render, then clears them. */
export function flashMessages(req: Request, res: Response, next: NextFunction): void {
  const messages: FlashMessage[] = req.session.flash ?? [];
  req.session.flash = [];
  res.locals.flash = messages;
  next();
}

export function setFlash(req: Request, message: FlashMessage): void {
  const existing = req.session.flash ?? [];
  req.session.flash = [...existing, message];
}
