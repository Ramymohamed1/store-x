import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { findAdminByEmail, type AdminUser } from '../models/admin-user.model.js';

/**
 * scrypt from Node's own crypto module: no native dependency to compile, and the
 * stored value carries its scheme and salt so it can be migrated later.
 * Format: scrypt$<salt hex>$<hash hex>
 */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const candidate = scryptSync(password, salt, 64);
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}

export async function authenticateAdmin(email: string, password: string): Promise<AdminUser | null> {
  const user = await findAdminByEmail(email);
  if (!user) {
    // Still burn the same work as a real check, so response time does not reveal
    // whether the email exists.
    verifyPassword(password, hashPassword('placeholder-password'));
    return null;
  }
  return verifyPassword(password, user.passwordHash) ? user : null;
}
