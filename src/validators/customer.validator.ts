import { z } from 'zod';

/**
 * A shopper's phone number is normalised to E.164 in the service, not here, so the
 * validator only checks that something plausible was typed and leaves the accepted
 * shapes in one place (src/lib/phone.ts).
 */
const phoneField = z.string().trim().min(8, 'validation.phone').max(20, 'validation.phone');

export const customerSignupSchema = z.object({
  name: z.string().trim().min(2, 'validation.nameShort').max(60, 'validation.nameLong'),
  phone: phoneField,
  password: z.string().min(8, 'validation.password').max(200, 'validation.passwordLong'),
  redirect: z.string().optional(),
});

export const customerLoginSchema = z.object({
  phone: phoneField,
  password: z.string().min(1, 'validation.required').max(200),
  redirect: z.string().optional(),
});

export type CustomerSignupInput = z.infer<typeof customerSignupSchema>;
export type CustomerLoginInput = z.infer<typeof customerLoginSchema>;
