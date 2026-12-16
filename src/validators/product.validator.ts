import { z } from 'zod';

const checkbox = z.preprocess((value) => value === 'on' || value === 'true' || value === true, z.boolean());

export const productSchema = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'validation.slug')
    .min(3, 'validation.slug')
    .max(60, 'validation.slug'),
  nameAr: z.string().trim().min(2, 'validation.nameShort').max(120, 'validation.nameLong'),
  nameEn: z.string().trim().min(2, 'validation.nameShort').max(120, 'validation.nameLong'),
  shortAr: z.string().trim().max(180).optional().default(''),
  shortEn: z.string().trim().max(180).optional().default(''),
  descriptionAr: z.string().trim().max(4000).optional().default(''),
  descriptionEn: z.string().trim().max(4000).optional().default(''),
  categoryId: z.coerce.number({ invalid_type_error: 'validation.category' }).int().positive('validation.category'),
  imagePath: z.string().trim().max(200).optional().default('/img/products/placeholder.jpg'),
  isActive: checkbox,
  isFeatured: checkbox,
});

export type ProductFormValues = z.infer<typeof productSchema>;

export const variantSchema = z.object({
  sku: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9-]{3,32}$/, 'validation.sku')
    .min(3, 'validation.sku'),
  labelAr: z.string().trim().min(1, 'validation.required').max(80, 'validation.nameLong'),
  labelEn: z.string().trim().min(1, 'validation.required').max(80, 'validation.nameLong'),
  priceEgp: z.coerce
    .number({ invalid_type_error: 'validation.price' })
    .min(1, 'validation.price')
    .max(1_000_000, 'validation.price'),
  stockQty: z.coerce.number({ invalid_type_error: 'validation.stock' }).int('validation.stock').min(0, 'validation.stock'),
});

export const variantStockSchema = z.object({
  stockQty: z.coerce.number({ invalid_type_error: 'validation.stock' }).int('validation.stock').min(0, 'validation.stock'),
  priceEgp: z.coerce.number({ invalid_type_error: 'validation.price' }).min(1, 'validation.price'),
  labelAr: z.string().trim().min(1, 'validation.required').max(80),
  labelEn: z.string().trim().min(1, 'validation.required').max(80),
  isActive: checkbox,
});
