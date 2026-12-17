import { z } from 'zod';

/** A phone number or an email address: whichever the shopper remembers. */
export const forgotSchema = z.object({
  handle: z.string().trim().min(3, 'validation.handle').max(120, 'validation.handle'),
});

export const resetSchema = z.object({
  password: z.string().min(8, 'validation.password').max(200, 'validation.passwordLong'),
});

/** The optional address a customer keeps on the account, for reset mail. */
export const customerEmailSchema = z.object({
  email: z.union([z.string().trim().email('validation.email'), z.literal('')]),
});
