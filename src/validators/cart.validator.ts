import { z } from 'zod';
import { MAX_QTY_PER_LINE } from '../config/constants.js';

export const addToCartSchema = z.object({
  variantId: z.coerce.number({ invalid_type_error: 'validation.required' }).int().positive('validation.required'),
  qty: z.coerce
    .number({ invalid_type_error: 'validation.qty' })
    .int('validation.qty')
    .min(1, 'validation.qty')
    .max(MAX_QTY_PER_LINE, 'validation.qty')
    .default(1),
});

export const updateQtySchema = z.object({
  qty: z.coerce
    .number({ invalid_type_error: 'validation.qty' })
    .int('validation.qty')
    .min(0, 'validation.qty')
    .max(MAX_QTY_PER_LINE, 'validation.qty'),
});
