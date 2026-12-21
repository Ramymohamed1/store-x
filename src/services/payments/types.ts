/**
 * What the shop needs from a payment provider, and nothing more.
 *
 * The rest of the code talks to this interface, so the sandbox adapter, a test
 * double and a real gateway are interchangeable. Card data never reaches the
 * shop: the provider's own iframe collects it, and the shop only ever sees a
 * payment key and a callback.
 */
export interface PaymentIntent {
  orderNumber: string;
  amountPiastres: number;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  city: string;
}

export interface PaymentSession {
  /** Where to send the browser. For Paymob this is the iframe URL. */
  redirectUrl: string;
  /** The provider's reference for this attempt. */
  providerReference: string;
  /** The provider's own order id, stored so a callback can be matched to us. */
  providerOrderId: string;
}

export interface PaymentCallback {
  /**
   * The provider's order id, taken from the signed part of the callback. This is
   * what the order is resolved by; `orderNumber` is only carried for logging.
   */
  providerOrderId: string;
  orderNumber: string;
  success: boolean;
  /** The transaction has not settled yet; it is not a payment, whatever `success` says. */
  pending: boolean;
  /** The money was given back after the fact, by the gateway or by the merchant. */
  isVoided: boolean;
  isRefunded: boolean;
  /** The currency the gateway charged in. A shop that prices in one currency refuses the rest. */
  currency: string;
  providerReference: string;
  amountPiastres: number;
  raw: Record<string, unknown>;
}

export interface PaymentGateway {
  readonly name: string;
  /** False when the provider is not configured, which the checkout page says plainly. */
  readonly isConfigured: boolean;
  createSession(intent: PaymentIntent): Promise<PaymentSession>;
  /** Verifies the provider's signature before anything is believed. */
  parseCallback(query: Record<string, unknown>, hmacSecret: string): PaymentCallback | null;
}
