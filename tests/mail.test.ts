/**
 * The email layer without a provider: the transport the shop falls back to, and
 * the two messages it sends. No database, no network.
 */
import { describe, expect, it } from 'vitest';
import { LogTransport } from '../src/services/mail/log.js';
import { mailStatus } from '../src/services/mail/index.js';
import { orderConfirmation, passwordReset } from '../src/services/mail/messages.js';
import type { OrderDetail } from '../src/models/order.model.js';

function order(overrides: Partial<OrderDetail> = {}): OrderDetail {
  return {
    id: 1,
    orderNumber: 'SX-2026-000123',
    customerId: null,
    customerName: 'سامي عبد الله',
    customerPhone: '01012345678',
    customerEmail: 'sami@example.com',
    governorateId: 1,
    governorateNameAr: 'الدقهلية',
    governorateNameEn: 'Dakahlia',
    city: 'المنصورة',
    addressLine: 'شارع الجمهورية 12',
    notes: '',
    paymentMethod: 'cod',
    paymentReference: '',
    paymentStatus: 'unpaid',
    status: 'pending',
    subtotalPiastres: 125000,
    discountPiastres: 0,
    couponCode: null,
    shippingPiastres: 0,
    totalPiastres: 125000,
    placedAt: new Date('2026-12-17T00:00:00Z'),
    updatedAt: new Date('2026-12-17T00:00:00Z'),
    items: [
      {
        id: 1,
        variantId: 1,
        productSlug: 'leather-loafers',
        productNameAr: 'حذاء لوفر جلد',
        productNameEn: 'Leather loafers',
        variantLabelAr: 'مقاس 42',
        variantLabelEn: 'Size 42',
        unitPricePiastres: 125000,
        qty: 1,
        lineTotalPiastres: 125000,
      },
    ],
    events: [],
    ...overrides,
  };
}

describe('the mail transport', () => {
  it('runs on the log when no provider is configured, and says it is not configured', async () => {
    const transport = new LogTransport();
    expect(transport.isConfigured).toBe(false);
    await expect(
      transport.send({ to: 'someone@example.com', subject: 'test', text: 'body' }),
    ).resolves.toBeUndefined();
  });

  it('reports the log as the provider when there are no credentials', () => {
    // The test environment sets no RESEND_API_KEY, which is the same state a
    // deployment is in before the operator adds one.
    expect(mailStatus()).toEqual({ provider: 'log', configured: false });
  });
});

describe('the order confirmation', () => {
  it('says the same thing in Arabic and in English, with the numbers in both', () => {
    const message = orderConfirmation(order(), 'https://store-x.example');
    expect(message.to).toBe('sami@example.com');
    expect(message.subject).toContain('SX-2026-000123');

    // Arabic first, then English, in one body.
    const [arabic, english] = message.text.split('--------------------------------');
    expect(arabic).toContain('تم استلام طلبك رقم SX-2026-000123');
    expect(arabic).toContain('حذاء لوفر جلد');
    expect(arabic).toContain('1,250.00');
    expect(english).toContain('We have your order SX-2026-000123');
    expect(english).toContain('Leather loafers');
    expect(english).toContain('EGP 1,250.00');
    expect(english).toContain('Cash on delivery');

    // The tracking link is the page the shopper already has access to.
    expect(message.text).toContain('https://store-x.example/orders/SX-2026-000123');
  });

  it('mentions a discount only when there was one, and free shipping as free', () => {
    const plain = orderConfirmation(order(), 'https://store-x.example');
    expect(plain.text).not.toContain('الخصم (');
    expect(plain.text).not.toContain('Discount (');
    expect(plain.text).toContain('الشحن: مجاني');

    const discounted = orderConfirmation(
      order({ discountPiastres: 12500, couponCode: 'SAVE10', totalPiastres: 112500 }),
      'https://store-x.example',
    );
    expect(discounted.text).toContain('الخصم (SAVE10): -');
    expect(discounted.text).toContain('Discount (SAVE10): -');
  });
});

describe('the password reset message', () => {
  it('carries the link, both languages, and the fact that it expires', () => {
    const message = passwordReset(
      { name: 'سامي عبد الله', email: 'sami@example.com' },
      'https://store-x.example/account/reset/abc123',
    );
    expect(message.to).toBe('sami@example.com');
    expect(message.text).toContain('https://store-x.example/account/reset/abc123');
    expect(message.text).toContain('الرابط صالح لمدة ساعة واحدة');
    expect(message.text).toContain('The link works once, for one hour.');
    expect(message.text).toContain('كلمة مرورك الحالية لم تتغير');
    expect(message.text).toContain('your current password still works');
  });
});
