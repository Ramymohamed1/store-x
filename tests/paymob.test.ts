/**
 * The part of a payment integration that decides whether money is real: the
 * signature check. A callback with a valid signature is believed; one without,
 * or with a tampered field, is refused before anything is written.
 */
import { describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import { PaymobGateway } from '../src/services/payments/paymob.js';

const secret = 'test-hmac-secret';
const gateway = new PaymobGateway();

const FIELDS = [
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
];

function sign(values: Record<string, string>): string {
  const concatenated = FIELDS.map((field) => values[field] ?? '').join('');
  return createHmac('sha512', secret).update(concatenated).digest('hex');
}

function callback(overrides: Record<string, string> = {}): Record<string, unknown> {
  const values: Record<string, string> = {
    amount_cents: '129900',
    created_at: '2026-12-16T20:00:00',
    currency: 'EGP',
    error_occured: 'false',
    has_parent_transaction: 'false',
    id: '987654',
    integration_id: '12345',
    is_3d_secure: 'true',
    is_auth: 'false',
    is_capture: 'false',
    is_refunded: 'false',
    is_standalone_payment: 'true',
    is_voided: 'false',
    order: '555',
    owner: '42',
    pending: 'false',
    'source_data.pan': '2346',
    'source_data.sub_type': 'MasterCard',
    'source_data.type': 'card',
    success: 'true',
    merchant_order_id: 'SX-261216-ABCD',
    ...overrides,
  };
  return { ...values, hmac: sign(values) };
}

describe('paymob callback signature', () => {
  it('accepts a correctly signed successful payment', () => {
    const parsed = gateway.parseCallback(callback(), secret);
    expect(parsed).not.toBeNull();
    expect(parsed!.success).toBe(true);
    expect(parsed!.amountPiastres).toBe(129900);
    expect(parsed!.orderNumber).toBe('SX-261216-ABCD');
    expect(parsed!.providerReference).toBe('987654');
  });

  it('refuses a callback whose amount was changed after signing', () => {
    const tampered = callback();
    tampered.amount_cents = '100';
    expect(gateway.parseCallback(tampered, secret)).toBeNull();
  });

  it('refuses a callback signed with the wrong secret', () => {
    expect(gateway.parseCallback(callback(), 'some-other-secret')).toBeNull();
  });

  it('refuses a callback with no signature at all', () => {
    const unsigned = callback();
    delete unsigned.hmac;
    expect(gateway.parseCallback(unsigned, secret)).toBeNull();
  });

  it('reads a declined payment as a failed one rather than throwing', () => {
    const parsed = gateway.parseCallback(callback({ success: 'false' }), secret);
    expect(parsed).not.toBeNull();
    expect(parsed!.success).toBe(false);
  });
});
