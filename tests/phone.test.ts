import { describe, expect, it } from 'vitest';
import {
  formatEgyptianMobile,
  fromE164,
  isValidEgyptianMobile,
  normalizeEgyptianMobile,
  toE164,
} from '../src/lib/phone.js';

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

  it('stores an account number in E.164, whatever was typed', () => {
    for (const typed of ['01012345678', '0101 234 5678', '+20 101 234 5678', '00201012345678', '201012345678']) {
      expect(toE164(typed)).toBe('+201012345678');
    }
    expect(toE164('0223456789')).toBeNull();
  });

  it('reads an account number back as the local form the courier dials', () => {
    expect(fromE164('+201012345678')).toBe('01012345678');
    expect(fromE164('+20101234567')).toBeNull();
    expect(fromE164('201012345678')).toBeNull();
    expect(fromE164('')).toBeNull();
  });
});
