import { logger } from '../../lib/logger.js';
import type { MailMessage, MailTransport } from './types.js';

/**
 * Resend, over its HTTP API: one POST and a JSON body, so no SMTP client and no
 * dependency is needed. The key is the operator's and lives in the environment;
 * without it this transport is never chosen.
 */
export class ResendTransport implements MailTransport {
  readonly name = 'resend';
  readonly isConfigured = true;

  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}

  async send(message: MailMessage): Promise<void> {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        from: this.from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      logger.error('mail provider refused the message', { status: response.status, text });
      throw new Error(`resend failed with ${response.status}`);
    }
  }
}
