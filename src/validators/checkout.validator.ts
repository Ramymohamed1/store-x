import { z } from 'zod';
import { isValidEgyptianMobile } from '../lib/phone.js';

export const checkoutSchema = z
  .object({
    customerName: z
      .string({ required_error: 'validation.required' })
      .trim()
      .min(2, 'validation.nameShort')
      .max(80, 'validation.nameLong'),
    customerPhone: z
      .string({ required_error: 'validation.required' })
      .trim()
      .refine((value) => isValidEgyptianMobile(value), 'validation.phone'),
    customerEmail: z
      .union([z.string().trim().email('validation.email'), z.literal('')])
      .optional()
      .transform((value) => (value ? value : null)),
    governorateId: z.coerce
      .number({ required_error: 'validation.governorate', invalid_type_error: 'validation.governorate' })
      .int('validation.governorate')
      .positive('validation.governorate'),
    city: z.string().trim().min(2, 'validation.cityShort').max(80, 'validation.cityShort'),
    addressLine: z.string().trim().min(10, 'validation.addressShort').max(300, 'validation.addressShort'),
    notes: z.string().trim().max(300, 'validation.notesLong').optional().default(''),
    paymentMethod: z.enum(['cod', 'instapay', 'card'], { errorMap: () => ({ message: 'validation.required' }) }),
    paymentReference: z.string().trim().max(60).optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (data.paymentMethod === 'instapay' && data.paymentReference.trim().length < 4) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['paymentReference'], message: 'validation.paymentRef' });
    }
  });

export type CheckoutFormValues = z.infer<typeof checkoutSchema>;

/** Keeps the form populated after a validation error, without trusting the values. */
export function checkoutEcho(raw: Record<string, unknown>) {
  const text = (key: string): string => (typeof raw[key] === 'string' ? (raw[key] as string) : '');
  return {
    customerName: text('customerName'),
    customerPhone: text('customerPhone'),
    customerEmail: text('customerEmail'),
    governorateId: text('governorateId'),
    city: text('city'),
    addressLine: text('addressLine'),
    notes: text('notes'),
    paymentMethod:
      text('paymentMethod') === 'instapay'
        ? 'instapay'
        : text('paymentMethod') === 'card'
          ? 'card'
          : 'cod',
    paymentReference: text('paymentReference'),
  };
}
