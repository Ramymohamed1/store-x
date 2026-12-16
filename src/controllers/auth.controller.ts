import type { Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import { authenticateAdmin } from '../services/auth.service.js';
import { loginSchema } from '../validators/auth.validator.js';
import { fieldErrors } from '../validators/errors.js';

export function loginForm(req: Request, res: Response): void {
  res.render('auth/login', {
    title: res.locals.t('admin.loginTitle'),
    errors: {},
    values: { email: '' },
  });
}

export async function login(req: Request, res: Response): Promise<void> {
  if (res.locals.rateLimited) {
    res.status(429).render('auth/login', {
      title: res.locals.t('admin.loginTitle'),
      errors: { _form: 'admin.tooManyAttempts' },
      values: { email: String(req.body.email ?? '') },
    });
    return;
  }

  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).render('auth/login', {
      title: res.locals.t('admin.loginTitle'),
      errors: fieldErrors(parsed.error),
      values: { email: String(req.body.email ?? '') },
    });
    return;
  }

  const user = await authenticateAdmin(parsed.data.email, parsed.data.password);
  if (!user) {
    res.status(401).render('auth/login', {
      title: res.locals.t('admin.loginTitle'),
      errors: { _form: 'admin.invalidCredentials' },
      values: { email: parsed.data.email },
    });
    return;
  }

  // New session id on sign-in: a token fixed before login must not become an
  // authenticated session. The language preference is carried over, so signing in
  // in English does not flip the admin back to Arabic.
  const preferredLang = req.session.lang;
  await new Promise<void>((resolve, reject) => {
    req.session.regenerate((error) => (error ? reject(error) : resolve()));
  });

  if (preferredLang) req.session.lang = preferredLang;
  req.session.admin = { id: user.id, email: user.email, name: user.name, role: user.role };
  req.session.csrfToken = randomBytes(32).toString('hex');
  res.redirect('/admin');
}

export function logout(req: Request, res: Response): void {
  req.session.destroy(() => {
    res.redirect('/admin/login');
  });
}
