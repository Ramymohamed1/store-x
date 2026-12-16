import { PaymobGateway } from './paymob.js';
import type { PaymentGateway } from './types.js';

/**
 * The gateway the shop talks to. One implementation today; the interface is what
 * the controllers see, so a second provider is a file rather than a rewrite.
 */
export const payments: PaymentGateway = new PaymobGateway();
export type { PaymentCallback, PaymentGateway, PaymentIntent, PaymentSession } from './types.js';
