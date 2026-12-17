import { z } from 'zod';

const checkbox = z.preprocess((value) => value === 'on' || value === 'true' || value === true, z.boolean());

/** An optional date from a datetime-local input; empty means "no bound". */
const optionalDate = z
  .string()
  .trim()
  .optional()
  .default('')
  .transform((value) => (value === '' ? null : new Date(value)))
  .refine((value) => value === null || !Number.isNaN(value.getTime()), 'validation.date');

export const couponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(3, 'validation.couponCode')
      .max(40, 'validation.couponCode')
      .regex(/^[A-Za-z0-9_-]+$/, 'validation.couponCode'),
    kind: z.enum(['percent', 'fixed'], { error: 'validation.couponKind' }),
    // A percentage is a number from 1 to 100; a fixed amount is entered in pounds
    // and stored in piastres, so the admin types money the way money is written.
    value: z.coerce.number({ error: 'validation.couponValue' }).positive('validation.couponValue'),
    minOrderEgp: z.coerce.number({ error: 'validation.couponMinimum' }).min(0).optional().default(0),
    maxUses: z.coerce.number({ error: 'validation.couponUses' }).int().min(0).optional().default(0),
    startsAt: optionalDate,
    endsAt: optionalDate,
    isActive: checkbox,
  })
  .superRefine((data, ctx) => {
    if (data.kind === 'percent' && (data.value <= 0 || data.value > 100)) {
      ctx.addIssue({ code: 'custom', path: ['value'], message: 'validation.couponPercent' });
    }
    if (data.kind === 'fixed' && data.value > 1_000_000) {
      ctx.addIssue({ code: 'custom', path: ['value'], message: 'validation.couponValue' });
    }
    if (data.startsAt && data.endsAt && data.startsAt.getTime() > data.endsAt.getTime()) {
      ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'validation.couponWindow' });
    }
  });

export type CouponFormValues = z.infer<typeof couponSchema>;

/** What the form shows back, in the units it was typed in. */
export function couponEcho(raw: Record<string, unknown>) {
  const kind = raw.kind === 'fixed' ? 'fixed' : 'percent';
  const value = typeof raw.value === 'string' ? raw.value : '';
  return {
    code: typeof raw.code === 'string' ? raw.code.toUpperCase() : '',
    kind,
    value: kind === 'fixed' && value !== '' ? value : value,
    minOrderEgp: typeof raw.minOrderEgp === 'string' ? raw.minOrderEgp : '0',
    maxUses: typeof raw.maxUses === 'string' ? raw.maxUses : '',
    startsAt: typeof raw.startsAt === 'string' ? raw.startsAt : '',
    endsAt: typeof raw.endsAt === 'string' ? raw.endsAt : '',
    isActive: raw.isActive === 'on' || raw.isActive === 'true',
  };
}
