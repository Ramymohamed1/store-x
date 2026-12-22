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
  // Required in every environment, with no fallback: a password that lives in the
  // repository is not a password. The check after the parse also refuses the value
  // .env.example used to ship, so copying the example is not enough.
  ADMIN_PASSWORD: z.string().min(8, 'ADMIN_PASSWORD must be at least 8 characters'),

  // Which catalogue an empty database is seeded with. 'general' is the shop this
  // app started as; 'clothing' is the garment demo. An existing database is never
  // re-seeded, so this only decides the first boot.
  STORE_PROFILE: z.enum(['general', 'clothing']).default('general'),

  // Off by default. On, /__rate-limit-key reports which address the limiter counted
  // a request against, so a ceiling that behaves differently on the live deployment
  // than on the machine can be looked at instead of guessed at.
  RATE_LIMIT_DEBUG: z
    .string()
    .optional()
    .transform((value) => value === '1' || value === 'true'),

  // The shop's own name, so one codebase can present any retailer. The default is
  // the name the app shipped under.
  STORE_NAME_AR: z.string().default('Store X'),
  STORE_NAME_EN: z.string().default('Store X'),

  // The theme a first-time visitor lands on. 'market' is the dark palette the shop
  // shipped with; 'light' is the paper one.
  DEFAULT_THEME: z.enum(['market', 'light']).default('market'),

  // Optional: where a placed order is announced, as a JSON POST. A WhatsApp gateway
  // or an automation platform both take this shape. Without it the back office still
  // offers a one-tap WhatsApp message to the customer.
  WHATSAPP_ORDER_WEBHOOK: z.string().default(''),

  // Paymob, optional. Without all three of the first values the card option is
  // simply not offered; the shop still runs on cash on delivery.
  PAYMOB_API_KEY: z.string().default(''),
  PAYMOB_INTEGRATION_ID: z.string().default(''),
  PAYMOB_IFRAME_ID: z.string().default(''),
  PAYMOB_HMAC_SECRET: z.string().default(''),
  PAYMOB_BASE_URL: z.string().url().default('https://accept.paymob.com'),

  // Cloudinary, optional. Without all three values a product picture is written to
  // the app's own filesystem, which is not durable on a hosted shop - so these are
  // what an operator should set. No credential ever lives in the repository.
  CLOUDINARY_CLOUD_NAME: z.string().default(''),
  CLOUDINARY_API_KEY: z.string().default(''),
  CLOUDINARY_API_SECRET: z.string().default(''),

  // Email, optional. Without both values a message is written to the log instead
  // of being delivered, and the back office says so. No credential ever lives in
  // the repository.
  RESEND_API_KEY: z.string().default(''),
  MAIL_FROM: z.string().default(''),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`).join('\n');
  console.error(
    `Invalid environment configuration:\n${details}\n\nCopy .env.example to .env and fill in the two secrets it asks for.`,
  );
  process.exit(1);
}

/**
 * Values that have already been published: the session secret .env.example used
 * to ship, and the development admin password that used to live in this file. A
 * deployment that keeps one of them has no secret at all - anyone reading the
 * repository could sign a session cookie, or open the back office with a password
 * printed in the README - so both are refused in every environment. Refusing them
 * only in production left the door open for a deployment that forgot NODE_ENV,
 * which then defaulted to development.
 */
const PUBLISHED_SESSION_SECRETS = new Set(['dev-only-change-me-0123456789abcdef0123456789abcdef']);
const PUBLISHED_ADMIN_PASSWORDS = new Set(['storex12345']);

const published: string[] = [];
if (PUBLISHED_SESSION_SECRETS.has(parsed.data.SESSION_SECRET)) {
  published.push(
    'SESSION_SECRET: this is a value that was published in .env.example. Generate your own with: ' +
      `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`,
  );
}
if (PUBLISHED_ADMIN_PASSWORDS.has(parsed.data.ADMIN_PASSWORD)) {
  published.push('ADMIN_PASSWORD: this is a value that was published in this repository. Choose one of your own.');
}
if (published.length > 0) {
  console.error(['Invalid environment configuration:', ...published.map((problem) => `  - ${problem}`), ''].join('\n'));
  process.exit(1);
}

export const env = { ...parsed.data };
export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
