import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('validation.email'),
  password: z.string().min(8, 'validation.password').max(200),
});

export const trackSchema = z.object({
  orderNumber: z.string().trim().min(4, 'validation.required').max(40),
  phone: z.string().trim().min(8, 'validation.phone').max(20, 'validation.phone'),
});

export const statusChangeSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'shipped', 'delivered', 'cancelled', 'returned']),
  note: z.string().trim().max(200).optional().default(''),
});
