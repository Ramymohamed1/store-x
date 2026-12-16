import { describe, expect, it } from 'vitest';
import { checkoutSchema } from '../src/validators/checkout.validator.js';
import { fieldErrors } from '../src/validators/errors.js';

const valid = {
  customerName: 'سلمى عبد الرحمن',
  customerPhone: '01012345678',
  customerEmail: '',
  governorateId: '1',
  city: 'مدينة نصر',
  addressLine: '١٢ شارع عباس العقاد، الدور الثالث',
  notes: '',
  paymentMethod: 'cod',
  paymentReference: '',
};

describe('checkout validation', () => {
  it('accepts a normal cash-on-delivery order and coerces the governorate id', () => {
    const parsed = checkoutSchema.parse(valid);
    expect(parsed.governorateId).toBe(1);
    expect(parsed.customerEmail).toBeNull();
  });

  it('rejects a bad mobile with a translation key, not an English sentence', () => {
    const result = checkoutSchema.safeParse({ ...valid, customerPhone: '12345' });
    expect(result.success).toBe(false);
    if (!result.success) expect(fieldErrors(result.error).customerPhone).toBe('validation.phone');
  });

  it('demands a transfer reference for InstaPay', () => {
    const result = checkoutSchema.safeParse({ ...valid, paymentMethod: 'instapay', paymentReference: '' });
    expect(result.success).toBe(false);
    if (!result.success) expect(fieldErrors(result.error).paymentReference).toBe('validation.paymentRef');
  });

  it('allows a short note but not a 301-character one', () => {
    expect(checkoutSchema.safeParse({ ...valid, notes: 'اتصل قبل الوصول' }).success).toBe(true);
    const tooLong = checkoutSchema.safeParse({ ...valid, notes: 'x'.repeat(301) });
    expect(tooLong.success).toBe(false);
  });

  it('rejects a one-character address', () => {
    const result = checkoutSchema.safeParse({ ...valid, addressLine: 'ش' });
    expect(result.success).toBe(false);
  });
});
