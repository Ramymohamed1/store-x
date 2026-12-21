import { createHmac, timingSafeEqual } from 'node:crypto';
import type { PaymentCallback, PaymentGateway, PaymentIntent, PaymentSession } from './types.js';
import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';

/**
 * Paymob, the Egyptian gateway, in sandbox mode.
 *
 * The flow is theirs, not ours: authenticate with an API key, register an order,
 * ask for a payment key, then send the browser to the iframe with that key. Card
 * data is typed into Paymob's iframe, so it never touches this server.
 *
 * Nothing here runs without credentials, and the credentials are the merchant's.
 * Without them `isConfigured` is false and the checkout page says the card
 * option is not available on this deployment rather than offering a button that
 * cannot work.
 */
export class PaymobGateway implements PaymentGateway {
  readonly name = 'paymob';

  get isConfigured(): boolean {
    return Boolean(env.PAYMOB_API_KEY && env.PAYMOB_INTEGRATION_ID && env.PAYMOB_IFRAME_ID);
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    const response = await fetch(`${env.PAYMOB_BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const text = await response.text();
      logger.error('paymob request failed', { path, status: response.status, text });
      throw new Error(`paymob ${path} failed with ${response.status}`);
    }
    return (await response.json()) as T;
  }

  async createSession(intent: PaymentIntent): Promise<PaymentSession> {
    if (!this.isConfigured) throw new Error('paymob is not configured');

    const auth = await this.post<{ token: string }>('/api/auth/tokens', { api_key: env.PAYMOB_API_KEY });

    const order = await this.post<{ id: number }>('/api/ecommerce/orders', {
      auth_token: auth.token,
      delivery_needed: false,
      amount_cents: intent.amountPiastres,
      currency: 'EGP',
      merchant_order_id: intent.orderNumber,
      items: [],
    });

    const key = await this.post<{ token: string }>('/api/acceptance/payment_keys', {
      auth_token: auth.token,
      amount_cents: intent.amountPiastres,
      expiration: 3600,
      order_id: order.id,
      currency: 'EGP',
      integration_id: Number(env.PAYMOB_INTEGRATION_ID),
      billing_data: {
        first_name: intent.customerName.split(' ')[0] || 'Customer',
        last_name: intent.customerName.split(' ').slice(1).join(' ') || 'Customer',
        phone_number: intent.customerPhone,
        email: intent.customerEmail ?? 'customer@store-x.test',
        city: intent.city,
        country: 'EG',
        street: 'NA',
        building: 'NA',
        floor: 'NA',
        apartment: 'NA',
        state: 'NA',
      },
    });

    return {
      redirectUrl: `${env.PAYMOB_BASE_URL}/api/acceptance/iframes/${env.PAYMOB_IFRAME_ID}?payment_token=${key.token}`,
      providerReference: String(order.id),
      providerOrderId: String(order.id),
    };
  }

  /**
   * Paymob sends a flat query of fields plus an `hmac` computed over a fixed
   * concatenation of them, in a fixed order, with the merchant's HMAC secret.
   * Nothing in the callback is believed until this matches: without it, anyone
   * could post "success=true" for an order they never paid for.
   */
  parseCallback(query: Record<string, unknown>, hmacSecret: string): PaymentCallback | null {
    const field = (name: string): string => {
      const value = query[name];
      if (value === undefined || value === null) return '';
      if (typeof value === 'object') return '';
      return String(value);
    };

    const concatenated = [
      'amount_cents',
      'created_at',
      'currency',
      'error_occured',
      'has_parent_transaction',
      'id',
      'integration_id',
      'is_3d_secure',
      'is_auth',
      'is_capture',
      'is_refunded',
      'is_standalone_payment',
      'is_voided',
      'order',
      'owner',
      'pending',
      'source_data.pan',
      'source_data.sub_type',
      'source_data.type',
      'success',
    ]
      .map((name) => field(name))
      .join('');

    const expected = createHmac('sha512', hmacSecret).update(concatenated).digest('hex');
    const received = field('hmac').toLowerCase();

    const expectedBuffer = Buffer.from(expected, 'utf8');
    const receivedBuffer = Buffer.from(received, 'utf8');
    if (expectedBuffer.length !== receivedBuffer.length) return null;
    if (!timingSafeEqual(expectedBuffer, receivedBuffer)) return null;

    return {
      // `order` is inside the signed string; `merchant_order_id` is not, so it is
      // carried for the log only and never decides which order is being paid.
      providerOrderId: field('order'),
      orderNumber: field('merchant_order_id'),
      success: field('success') === 'true',
      pending: field('pending') === 'true',
      isVoided: field('is_voided') === 'true',
      isRefunded: field('is_refunded') === 'true',
      currency: field('currency'),
      providerReference: field('id'),
      amountPiastres: Number(field('amount_cents') || 0),
      raw: query,
    };
  }
}
