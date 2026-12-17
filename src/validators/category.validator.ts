import { z } from 'zod';

export const categorySchema = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'validation.slug')
    .min(2, 'validation.slug')
    .max(60, 'validation.slug'),
  nameAr: z.string().trim().min(2, 'validation.nameShort').max(80, 'validation.nameLong'),
  nameEn: z.string().trim().min(2, 'validation.nameShort').max(80, 'validation.nameLong'),
  sortOrder: z.coerce
    .number({ error: 'validation.sortOrder' })
    .int('validation.sortOrder')
    .min(0, 'validation.sortOrder')
    .max(999, 'validation.sortOrder'),
});

export type CategoryFormValues = z.infer<typeof categorySchema>;

/** What the form shows back after a rejected submit, in the admin's own words. */
export function categoryEcho(body: Record<string, unknown>) {
  const text = (value: unknown) => (typeof value === 'string' ? value : '');
  return {
    slug: text(body.slug),
    nameAr: text(body.nameAr),
    nameEn: text(body.nameEn),
    sortOrder: text(body.sortOrder),
  };
}
