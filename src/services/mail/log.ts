import { logger } from '../../lib/logger.js';
import type { MailMessage, MailTransport } from './types.js';

/**
 * The transport a shop without a provider runs on: the message is written to
 * the log, whole, so it can be read there. Nothing is delivered, and
 * `isConfigured` says so, so the back office can tell the operator that email is
 * not set up rather than leaving them to wonder.
 */
export class LogTransport implements MailTransport {
  readonly name = 'log';
  readonly isConfigured = false;

  async send(message: MailMessage): Promise<void> {
    logger.info(`mail (no provider configured, written to the log)\n  to: ${message.to}\n  subject: ${message.subject}\n${message.text}`);
  }
}
