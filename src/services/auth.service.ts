import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { findAdminByEmail, type AdminUser } from '../models/admin-user.model.js';

/**
 * Passwords are bcrypt, twelve rounds. bcryptjs is the pure-JavaScript
 * implementation of the same algorithm, so there is no native build step on a
 * deploy host, and the stored value carries its cost and salt inside it.
 *
 * The scrypt format from the first version is still verifiable: an existing hash
 * keeps working, and it is replaced with a bcrypt one the next time that account
 * signs in successfully. That way nobody is locked out by the change and no
 * password has to be reset by hand.
 */
const BCRYPT_ROUNDS = 12;

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, BCRYPT_ROUNDS);
}

function verifyScrypt(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const candidate = scryptSync(password, salt, 64);
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}

export function verifyPassword(password: string, stored: string): boolean {
  if (stored.startsWith('scrypt$')) return verifyScrypt(password, stored);
  if (!stored.startsWith('$2')) return false;
  return bcrypt.compareSync(password, stored);
}

/**
 * Spend the same work as a real check when there is no account to check against,
 * so response time does not reveal whether a phone number or an email exists.
 */
export function burnPasswordCheck(password: string): void {
  bcrypt.compareSync(password, '$2a$12$0000000000000000000000000000000000000000000000000000');
}

/** True when a stored hash uses a scheme we have moved away from. */
export function needsRehash(stored: string): boolean {
  return !stored.startsWith('$2');
}

export async function authenticateAdmin(email: string, password: string): Promise<AdminUser | null> {
  const user = await findAdminByEmail(email);
  if (!user) {
    // Still burn the same work as a real check, so response time does not reveal
    // whether the email exists.
    burnPasswordCheck(password);
    return null;
  }
  if (!verifyPassword(password, user.passwordHash)) return null;

  if (needsRehash(user.passwordHash)) {
    const { rehashAdminPassword } = await import('../models/admin-user.model.js');
    await rehashAdminPassword(user.id, hashPassword(password));
  }

  return user;
}
