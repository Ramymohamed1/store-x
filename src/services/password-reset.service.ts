import { createHash, randomBytes } from 'node:crypto';
import { findCustomerByEmail, findCustomerByPhone, updateCustomerPasswordHash, type Customer } from '../models/customer.model.js';
import { consumePasswordReset, createPasswordReset, findUsableReset } from '../models/password-reset.model.js';
import { hashPassword } from './auth.service.js';
import { sendMail } from './mail/index.js';
import { passwordReset } from './mail/messages.js';
import { toE164 } from '../lib/phone.js';

/** One hour, and one use. Long enough for a mail client, short enough to matter. */
const RESET_TTL_MS = 60 * 60 * 1000;

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Finds the account behind "a phone number or an email address", in that order.
 * A number is normalised the same way sign-in normalises it, so the local shape
 * (010...) and the stored one (+2010...) both find the same person.
 */
export async function findAccountByHandle(handle: string): Promise<Customer | null> {
  const trimmed = handle.trim();
  if (trimmed.includes('@')) return findCustomerByEmail(trimmed);
  const e164 = toE164(trimmed);
  return e164 ? findCustomerByPhone(e164) : null;
}

/**
 * Starts a reset. The caller is told nothing about whether the account exists or
 * has an email, so the form cannot be used to find out who shops here; the
 * message only goes out when there is somewhere to send it.
 */
export async function requestPasswordReset(handle: string, origin: string): Promise<void> {
  const customer = await findAccountByHandle(handle);
  if (!customer?.email) return;

  const token = randomBytes(32).toString('base64url');
  await createPasswordReset({
    customerId: customer.id,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + RESET_TTL_MS),
  });

  const link = `${origin}/account/reset/${token}`;
  await sendMail(passwordReset({ name: customer.name, email: customer.email }, link), `password reset ${customer.id}`);
}

export type ResetResult = 'ok' | 'invalid';

/**
 * Spends a token and sets the new password. The token is consumed before the
 * password is written, so two tabs submitting the same link cannot both succeed.
 */
export async function resetPassword(token: string, newPassword: string): Promise<ResetResult> {
  if (!token) return 'invalid';
  const reset = await findUsableReset(hashToken(token));
  if (!reset) return 'invalid';
  if (!(await consumePasswordReset(reset.id))) return 'invalid';

  await updateCustomerPasswordHash(reset.customerId, hashPassword(newPassword));
  return 'ok';
}

/** Exposed for the test that proves a stored hash is not the token itself. */
export const tokenDigest = hashToken;
