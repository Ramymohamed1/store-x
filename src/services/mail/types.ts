/**
 * What the shop needs from an email provider, and nothing more.
 *
 * The rest of the code talks to this interface, so the log transport that a
 * laptop runs on, a test double and a real provider are interchangeable. A
 * message is plain text in both languages: it is read in a mail client the shop
 * does not control, and a text body cannot break.
 */
export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface MailTransport {
  readonly name: string;
  /**
   * False when no provider is configured. The shop still works: the message is
   * written to the log instead, which is enough to see what would have been sent
   * and is what a development machine wants.
   */
  readonly isConfigured: boolean;
  send(message: MailMessage): Promise<void>;
}
