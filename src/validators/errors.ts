import { z } from 'zod';

/**
 * Zod messages are translation keys ('validation.phone'), not sentences, so the
 * view can render them in the customer's language. This flattens a ZodError into
 * { field: key } for the form.
 */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : '_form';
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
