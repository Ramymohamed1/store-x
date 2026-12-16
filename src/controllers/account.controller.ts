import type { Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import { authenticateCustomer, registerCustomer } from '../services/customer-auth.service.js';
import { customerLoginSchema, customerSignupSchema } from '../validators/customer.validator.js';
import { fieldErrors } from '../validators/errors.js';
import { setFlash } from '../middleware/flash.js';
import { safeRedirectPath } from '../lib/async-handler.js';
import { moveCartToSession } from '../models/cart.model.js';
import { mergeGuestWishlist } from '../models/wishlist.model.js';
import { findCustomerById, listCustomerOrders } from '../models/customer.model.js';
import { formatEgyptianMobile, fromE164 } from '../lib/phone.js';
import type { Customer } from '../models/customer.model.js';

/**
 * The one place a shopper's session is written.
 *
 * Adding an SMS code later means asking for it before this call, not changing it:
 * the account row already carries phone_verified_at, and every route reads the
 * session this writes.
 */
async function signIn(req: Request, customer: Customer): Promise<void> {
  const previousSessionId = req.sessionID;
  const carriedLang = req.session.lang;
  const carriedOrders = req.session.orderAccess;

  // New session id on sign-in, exactly as the admin login does: a session id an
  // attacker fixed before sign-in must not become an authenticated session.
  await new Promise<void>((resolve, reject) => {
    req.session.regenerate((error) => (error ? reject(error) : resolve()));
  });

  if (carriedLang) req.session.lang = carriedLang;
  if (carriedOrders) req.session.orderAccess = carriedOrders;
  req.session.customer = { id: customer.id, name: customer.name, phone: customer.phone };
  // A token minted before sign-in must not survive it either.
  req.session.csrfToken = randomBytes(32).toString('hex');

  // The cart and the guest wish list were owned by the session that just went
  // away. Without this, signing in would empty the basket on the way in.
  await moveCartToSession(previousSessionId, req.sessionID);
  await mergeGuestWishlist(previousSessionId, customer.id);
}

function redirectAfter(req: Request): string {
  return safeRedirectPath(req.query.redirect ?? req.body.redirect, '/account');
}

export function signupForm(req: Request, res: Response): void {
  res.render('account/signup', {
    title: res.locals.t('account.signupTitle'),
    errors: {},
    values: { name: '', phone: '' },
    redirect: safeRedirectPath(req.query.redirect, ''),
  });
}

export async function signup(req: Request, res: Response): Promise<void> {
  const values = { name: String(req.body.name ?? ''), phone: String(req.body.phone ?? '') };
  const render = (status: number, errors: Record<string, string>): void => {
    res.status(status).render('account/signup', {
      title: res.locals.t('account.signupTitle'),
      errors,
      values,
      redirect: safeRedirectPath(req.body.redirect, ''),
    });
  };

  if (res.locals.rateLimited) {
    render(429, { _form: 'account.tooManyAttempts' });
    return;
  }

  const parsed = customerSignupSchema.safeParse(req.body);
  if (!parsed.success) {
    render(422, fieldErrors(parsed.error));
    return;
  }

  const result = await registerCustomer(parsed.data);
  if (!result.ok) {
    // The phone error is the one place this can be specific: the visitor is
    // registering, and "that number already has an account" is what they need to
    // hear. Sign-in stays generic.
    render(422, { phone: result.reason === 'taken' ? 'account.phoneTaken' : 'validation.phone' });
    return;
  }

  await signIn(req, result.customer);
  setFlash(req, { type: 'success', text: res.locals.t('account.created') });
  res.redirect(safeRedirectPath(req.body.redirect, '/account'));
}

export function loginForm(req: Request, res: Response): void {
  res.render('account/login', {
    title: res.locals.t('account.loginTitle'),
    errors: {},
    values: { phone: '' },
    redirect: safeRedirectPath(req.query.redirect, ''),
  });
}

export async function login(req: Request, res: Response): Promise<void> {
  const values = { phone: String(req.body.phone ?? '') };
  const render = (status: number, errors: Record<string, string>): void => {
    res.status(status).render('account/login', {
      title: res.locals.t('account.loginTitle'),
      errors,
      values,
      redirect: safeRedirectPath(req.body.redirect, ''),
    });
  };

  if (res.locals.rateLimited) {
    render(429, { _form: 'account.tooManyAttempts' });
    return;
  }

  const parsed = customerLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    render(422, fieldErrors(parsed.error));
    return;
  }

  const customer = await authenticateCustomer(parsed.data.phone, parsed.data.password);
  if (!customer) {
    // One message for an unknown number and a wrong password alike.
    render(401, { _form: 'account.badCredentials' });
    return;
  }

  await signIn(req, customer);
  setFlash(req, { type: 'success', text: res.locals.t('account.welcomeBack') });
  res.redirect(redirectAfter(req));
}

export function logout(req: Request, res: Response): void {
  req.session.destroy(() => {
    res.clearCookie('storex.sid');
    res.redirect('/');
  });
}

export async function dashboard(req: Request, res: Response): Promise<void> {
  const session = req.session.customer!;
  const account = await findCustomerById(session.id);

  // The account can be gone (deleted from the admin side) while a session still
  // points at it. Drop the session rather than render a page with no owner.
  if (!account) {
    req.session.destroy(() => {
      res.redirect('/account/login');
    });
    return;
  }

  const phoneLocal = fromE164(account.phone) ?? '';
  const orders = await listCustomerOrders(account.id, phoneLocal);

  res.render('account/index', {
    title: res.locals.t('account.title'),
    account: { name: account.name, phone: account.phone },
    phoneDisplay: formatEgyptianMobile(phoneLocal),
    memberSince: account.createdAt,
    orders,
  });
}
