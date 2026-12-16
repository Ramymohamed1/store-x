import { describe, expect, it } from 'vitest';
import { scryptSync, randomBytes } from 'node:crypto';
import { hashPassword, needsRehash, verifyPassword } from '../src/services/auth.service.js';

describe('password hashing', () => {
  it('stores a bcrypt hash that carries its own cost and salt', () => {
    const stored = hashPassword('storex12345');
    expect(stored.startsWith('$2')).toBe(true);
    expect(stored).not.toContain('storex12345');
    expect(stored.length).toBeGreaterThan(50);
  });

  it('accepts the right password and refuses the wrong one', () => {
    const stored = hashPassword('correct horse battery staple');
    expect(verifyPassword('correct horse battery staple', stored)).toBe(true);
    expect(verifyPassword('correct horse battery stapl', stored)).toBe(false);
    expect(verifyPassword('', stored)).toBe(false);
  });

  it('salts each hash, so the same password does not produce the same value', () => {
    expect(hashPassword('same-password')).not.toBe(hashPassword('same-password'));
  });

  it('still verifies an scrypt hash from the first version, and flags it for rehashing', () => {
    const salt = randomBytes(16).toString('hex');
    const legacy = `scrypt$${salt}$${scryptSync('legacy-password', salt, 64).toString('hex')}`;

    expect(verifyPassword('legacy-password', legacy)).toBe(true);
    expect(verifyPassword('wrong', legacy)).toBe(false);
    expect(needsRehash(legacy)).toBe(true);
    expect(needsRehash(hashPassword('x'))).toBe(false);
  });

  it('refuses a value that is not a hash at all', () => {
    expect(verifyPassword('anything', 'not-a-hash')).toBe(false);
    expect(verifyPassword('anything', '')).toBe(false);
  });
});
