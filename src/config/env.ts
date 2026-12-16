import 'dotenv/config';
import { z } from 'zod';

/**
 * Environment is parsed once, at boot, and the process refuses to start if it is
 * wrong. Reading process.env from anywhere else in the codebase is a bug.
 */
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 characters'),
  ADMIN_EMAIL: z.string().email().default('admin@store-x.test'),
  // Optional here, then required by the check below when NODE_ENV is production.
  // The development default is for `npm run dev` on a laptop and nowhere else.
  ADMIN_PASSWORD: z.string().min(8).optional(),

  // Paymob, optional. Without all three of the first values the card option is
  // simply not offered; the shop still runs on cash on delivery.
  PAYMOB_API_KEY: z.string().default(''),
  PAYMOB_INTEGRATION_ID: z.string().default(''),
  PAYMOB_IFRAME_ID: z.string().default(''),
  PAYMOB_HMAC_SECRET: z.string().default(''),
  PAYMOB_BASE_URL: z.string().url().default('https://accept.paymob.com'),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`).join('\n');
  console.error(`Invalid environment configuration:\n${details}\n\nCopy .env.example to .env and try again.`);
  process.exit(1);
}

/** The admin password a laptop may fall back to. Never used in production. */
const DEVELOPMENT_ADMIN_PASSWORD = 'storex12345';

const isProductionEnv = parsed.data.NODE_ENV === 'production';
if (isProductionEnv && !parsed.data.ADMIN_PASSWORD) {
  console.error(
    'Invalid environment configuration:\n  - ADMIN_PASSWORD: required when NODE_ENV is production\n\n' +
      'Set it on the host. The development default is not used in production.',
  );
  process.exit(1);
}

export const env = {
  ...parsed.data,
  ADMIN_PASSWORD: parsed.data.ADMIN_PASSWORD ?? DEVELOPMENT_ADMIN_PASSWORD,
};
export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
