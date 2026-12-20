import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import { formatEGP } from '../lib/money.js';
import { toE164 } from '../lib/phone.js';
import type { OrderDetail } from '../models/order.model.js';

/**
 * wa.me wants the number in international form with no plus, so a local
 * "01xxxxxxxxx" has to become "20…" first. A number that cannot be read is left
 * as its own digits rather than sent to a stranger's country code.
 */
function digits(phone: string): string {
  const e164 = toE164(phone);
  return (e164 ?? phone).replace(/[^0-9]/g, '');
}

/**
 * The order as the shop owner reads it on a phone: one line per garment with the
 * size and colour that were actually bought, then the money and the address.
 */
export function orderMessage(order: OrderDetail): string {
  const lines: string[] = [];
  lines.push(`طلب جديد ${order.orderNumber}`);
  lines.push('');
  order.items.forEach((item) => {
    lines.push(`• ${item.productNameAr} — ${item.variantLabelAr} × ${item.qty}`);
  });
  lines.push('');
  lines.push(`الإجمالي: ${formatEGP(order.totalPiastres, 'ar')}`);
  lines.push(
    order.paymentMethod === 'cod' ? 'الدفع عند الاستلام' : `تحويل إنستاباي ${order.paymentReference}`,
  );
  lines.push('');
  lines.push(`${order.customerName} — ${order.customerPhone}`);
  lines.push(`${order.governorateNameAr}، ${order.city}، ${order.addressLine}`);
  if (order.notes) lines.push(`ملاحظات: ${order.notes}`);
  return lines.join('\n');
}

/**
 * A link that opens WhatsApp on the customer's number with the order written
 * out, so the shop can confirm delivery in one tap. It sends nothing by itself:
 * the owner reads it and presses send.
 */
export function customerWhatsAppLink(order: OrderDetail): string {
  return `https://wa.me/${digits(order.customerPhone)}?text=${encodeURIComponent(orderMessage(order))}`;
}

/**
 * An optional webhook for a WhatsApp sender the owner already runs. It is best
 * effort: a sender having a bad minute must never turn a placed order into an
 * error page, so nothing here raises.
 */
export async function notifyOrder(order: OrderDetail): Promise<void> {
  if (!env.WHATSAPP_ORDER_WEBHOOK) return;
  try {
    await fetch(env.WHATSAPP_ORDER_WEBHOOK, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        orderNumber: order.orderNumber,
        text: orderMessage(order),
        customer: { name: order.customerName, phone: order.customerPhone },
        totalPiastres: order.totalPiastres,
        items: order.items.map((item) => ({
          name: item.productNameAr,
          variant: item.variantLabelAr,
          qty: item.qty,
        })),
      }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (error) {
    logger.warn('whatsapp order webhook failed', error);
  }
}
