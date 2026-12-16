import { describe, expect, it } from 'vitest';
import { formatEgyptianMobile, isValidEgyptianMobile, normalizeEgyptianMobile } from '../src/lib/phone.js';

describe('Egyptian mobile numbers', () => {
  it('accepts every live prefix', () => {
    for (const number of ['01012345678', '01112345678', '01212345678', '01512345678']) {
      expect(normalizeEgyptianMobile(number)).toBe(number);
    }
  });

  it('normalises the forms people actually type', () => {
    expect(normalizeEgyptianMobile('0101 234 5678')).toBe('01012345678');
    expect(normalizeEgyptianMobile('+20 101 234 5678')).toBe('01012345678');
    expect(normalizeEgyptianMobile('00201012345678')).toBe('01012345678');
    expect(normalizeEgyptianMobile('201012345678')).toBe('01012345678');
    expect(normalizeEgyptianMobile('1012345678')).toBe('01012345678');
  });

  it('rejects landlines, short numbers and wrong prefixes', () => {
    expect(isValidEgyptianMobile('0223456789')).toBe(false);
    expect(isValidEgyptianMobile('0101234567')).toBe(false);
    expect(isValidEgyptianMobile('01312345678')).toBe(false);
    expect(isValidEgyptianMobile('hello')).toBe(false);
    expect(normalizeEgyptianMobile('')).toBeNull();
  });

  it('formats for a courier sheet', () => {
    expect(formatEgyptianMobile('01012345678')).toBe('0101 234 5678');
  });
});
