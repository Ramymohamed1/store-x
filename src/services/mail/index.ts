import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import { LogTransport } from './log.js';
import { ResendTransport } from './resend.js';
import type { MailMessage, MailTransport } from './types.js';

/**
 * The transport the shop sends through. A provider is chosen only when its
 * credentials are present; otherwise the log transport stands in, which is what
 * a development machine and an unconfigured deployment get.
 */
export const mail: MailTransport =
  env.RESEND_API_KEY && env.MAIL_FROM
    ? new ResendTransport(env.RESEND_API_KEY, env.MAIL_FROM)
    : new LogTransport();

/**
 * Sending is a side effect of something that already happened: an order was
 * placed, a reset was asked for. A provider having a bad minute must never turn
 * that into an error the shopper sees, so this is the only way the rest of the
 * code sends, and it reports failure without raising it.
 */
export async function sendMail(message: MailMessage, context: string): Promise<boolean> {
  try {
    await mail.send(message);
    return true;
  } catch (error) {
    logger.error(`mail was not sent (${context})`, error);
    return false;
  }
}

export function mailStatus(): { provider: string; configured: boolean } {
  return { provider: mail.name, configured: mail.isConfigured };
}

export type { MailMessage, MailTransport } from './types.js';
