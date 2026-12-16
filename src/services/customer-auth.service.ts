import { burnPasswordCheck, hashPassword, needsRehash, verifyPassword } from './auth.service.js';
import {
  findCustomerByPhone,
  insertCustomer,
  updateCustomerPasswordHash,
  type Customer,
} from '../models/customer.model.js';
import { toE164 } from '../lib/phone.js';

/**
 * Signing a shopper in.
 *
 * The phone number is the identity and a password is the credential. Everything an
 * SMS code would need later is already here: the account row has
 * phone_verified_at, and sign-in goes through authenticateCustomer() and then one
 * place that writes the session, so adding "we sent you a code" changes those two
 * points and nothing else.
 */
export type SignupResult =
  | { ok: true; customer: Customer }
  | { ok: false; reason: 'phone' | 'taken' };

export async function registerCustomer(input: {
  name: string;
  phone: string;
  password: string;
}): Promise<SignupResult> {
  const phone = toE164(input.phone);
  if (!phone) return { ok: false, reason: 'phone' };

  // Checked before the insert so the answer is a form error rather than a 500, and
  // the unique constraint on the column is the real guard against a race.
  if (await findCustomerByPhone(phone)) return { ok: false, reason: 'taken' };

  const customer = await insertCustomer({
    phone,
    name: input.name.trim(),
    passwordHash: hashPassword(input.password),
  });
  return { ok: true, customer };
}

export async function authenticateCustomer(phoneInput: string, password: string): Promise<Customer | null> {
  const phone = toE164(phoneInput);
  if (!phone) {
    burnPasswordCheck(password);
    return null;
  }

  const customer = await findCustomerByPhone(phone);
  if (!customer) {
    burnPasswordCheck(password);
    return null;
  }
  if (!verifyPassword(password, customer.passwordHash)) return null;

  if (needsRehash(customer.passwordHash)) {
    await updateCustomerPasswordHash(customer.id, hashPassword(password));
  }

  return customer;
}
