import { describe, expect, it } from 'vitest';
import { formatEGP, formatEGPCompact, toEgpInput, toPiastres } from '../src/lib/money.js';

describe('money', () => {
  it('keeps money in integer piastres', () => {
    expect(toPiastres(1299.5)).toBe(129950);
    expect(toPiastres('1,299.50')).toBe(129950);
    expect(toPiastres('abc')).toBe(0);
  });

  it('rounds instead of truncating, so 0.1 + 0.2 style input cannot lose a piastre', () => {
    expect(toPiastres(19.99)).toBe(1999);
    expect(toPiastres(0.005)).toBe(1);
    expect(toPiastres(0.004)).toBe(0);
  });

  it('formats in Egyptian pounds for both languages', () => {
    expect(formatEGP(129950, 'ar')).toBe('\u2067ج.م 1,299.50\u2069');
    expect(formatEGP(129950, 'en')).toBe('EGP 1,299.50');
    expect(formatEGPCompact(129900, 'ar')).toBe('\u2067ج.م 1,299\u2069');
    expect(formatEGPCompact(129950, 'ar')).toBe('\u2067ج.م 1,299.50\u2069');
  });

  it('round-trips through the admin form shape', () => {
    expect(toEgpInput(245000)).toBe('2450.00');
    expect(toPiastres(toEgpInput(245000))).toBe(245000);
  });
});
