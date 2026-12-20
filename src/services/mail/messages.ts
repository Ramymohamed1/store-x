import { env } from '../../config/env.js';
import { formatEGP } from '../../lib/money.js';
import type { OrderDetail } from '../../models/order.model.js';
import type { MailMessage } from './types.js';

/**
 * The shop writes in Arabic and English in step everywhere else, so its mail does
 * the same: the Arabic first, then the same message in English, separated by a
 * rule. A plain-text body is deliberate - it cannot be broken by a mail client,
 * and it stays readable in a terminal when no provider is configured.
 */
/** The shop signs its mail with its own name, not with a name from a template. */
const storeAr = env.STORE_NAME_AR;
const storeEn = env.STORE_NAME_EN;

function bilingual(ar: string, en: string): string {
  return `${ar}\n\n--------------------------------\n\n${en}`;
}

function paymentMethod(ar: boolean, method: OrderDetail['paymentMethod']): string {
  if (method === 'instapay') return ar ? 'تحويل إنستاباي' : 'InstaPay transfer';
  if (method === 'card') return ar ? 'بطاقة بنكية' : 'Card';
  return ar ? 'الدفع عند الاستلام' : 'Cash on delivery';
}

function address(order: OrderDetail, ar: boolean): string {
  return ar
    ? `${order.governorateNameAr}، ${order.city}، ${order.addressLine}`
    : `${order.governorateNameEn}, ${order.city}, ${order.addressLine}`;
}

/**
 * The confirmation a shopper gets the moment an order is placed. It repeats what
 * the confirmation page says, because that page is gone as soon as the tab is
 * closed and this is the copy they can search for later.
 */
export function orderConfirmation(order: OrderDetail, shopUrl: string): MailMessage {
  const lines = (ar: boolean) =>
    order.items
      .map((item) => {
        const name = ar ? item.productNameAr : item.productNameEn;
        const label = ar ? item.variantLabelAr : item.variantLabelEn;
        const total = formatEGP(item.lineTotalPiastres, ar ? 'ar' : 'en');
        return `- ${name} (${label}) × ${item.qty} = ${total}`;
      })
      .join('\n');

  const arabic = [
    `مرحبًا ${order.customerName}،`,
    '',
    `تم استلام طلبك رقم ${order.orderNumber} في ${storeAr}، وهذا ملخّصه.`,
    '',
    lines(true),
    '',
    `المجموع قبل الخصم: ${formatEGP(order.subtotalPiastres, 'ar')}`,
    ...(order.discountPiastres > 0
      ? [`الخصم${order.couponCode ? ` (${order.couponCode})` : ''}: -${formatEGP(order.discountPiastres, 'ar')}`]
      : []),
    `الشحن: ${order.shippingPiastres === 0 ? 'مجاني' : formatEGP(order.shippingPiastres, 'ar')}`,
    `الإجمالي: ${formatEGP(order.totalPiastres, 'ar')}`,
    `طريقة الدفع: ${paymentMethod(true, order.paymentMethod)}`,
    `التوصيل إلى: ${address(order, true)}`,
    `هاتف التواصل: ${order.customerPhone}`,
    '',
    `لمتابعة الطلب: ${shopUrl}/orders/${order.orderNumber}`,
    '',
    'شكرًا لثقتك بنا.',
    storeAr,
  ].join('\n');

  const english = [
    `Hello ${order.customerName},`,
    '',
    `We have your order ${order.orderNumber} at ${storeEn}. Here is what it contains.`,
    '',
    lines(false),
    '',
    `Subtotal: ${formatEGP(order.subtotalPiastres, 'en')}`,
    ...(order.discountPiastres > 0
      ? [`Discount${order.couponCode ? ` (${order.couponCode})` : ''}: -${formatEGP(order.discountPiastres, 'en')}`]
      : []),
    `Shipping: ${order.shippingPiastres === 0 ? 'free' : formatEGP(order.shippingPiastres, 'en')}`,
    `Total: ${formatEGP(order.totalPiastres, 'en')}`,
    `Payment: ${paymentMethod(false, order.paymentMethod)}`,
    `Delivering to: ${address(order, false)}`,
    `Contact number: ${order.customerPhone}`,
    '',
    `Track it here: ${shopUrl}/orders/${order.orderNumber}`,
    '',
    'Thank you for shopping with us.',
    storeEn,
  ].join('\n');

  return {
    to: order.customerEmail ?? '',
    subject: `طلبك ${order.orderNumber} · Your order ${order.orderNumber}`,
    text: bilingual(arabic, english),
  };
}

/** The link a shopper follows to choose a new password. */
export function passwordReset(recipient: { name: string; email: string }, link: string): MailMessage {
  const arabic = [
    `مرحبًا ${recipient.name}،`,
    '',
    `وصلنا طلب لإعادة تعيين كلمة المرور على حسابك في ${storeAr}.`,
    'افتح الرابط التالي لاختيار كلمة مرور جديدة:',
    '',
    link,
    '',
    'الرابط صالح لمدة ساعة واحدة، ولمرة واحدة فقط.',
    'إذا لم تطلب أنت هذا، فتجاهل هذه الرسالة؛ كلمة مرورك الحالية لم تتغير.',
    '',
    storeAr,
  ].join('\n');

  const english = [
    `Hello ${recipient.name},`,
    '',
    `Someone asked to reset the password on your ${storeEn} account.`,
    'Open this link to choose a new one:',
    '',
    link,
    '',
    'The link works once, for one hour.',
    'If this was not you, ignore this message: your current password still works.',
    '',
    storeEn,
  ].join('\n');

  return {
    to: recipient.email,
    subject: 'إعادة تعيين كلمة المرور · Reset your password',
    text: bilingual(arabic, english),
  };
}
