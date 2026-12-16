/**
 * Egyptian mobile numbers.
 *
 * Accepted on input: 01012345678, 0101 234 5678, +201012345678, 00201012345678,
 * 201012345678. Stored on an order: 11 digits, always starting with 01, because
 * that is the form a courier dials. Stored on an account: E.164, because that is
 * the form that stays unambiguous outside Egypt.
 *
 * Landlines are deliberately not accepted for delivery: the courier calls the
 * number to arrange the drop-off, so a landline is a failed delivery.
 */
const MOBILE = /^01[0125]\d{8}$/;

export function normalizeEgyptianMobile(input: string): string | null {
  let digits = String(input ?? '').replace(/[^\d+]/g, '');

  if (digits.startsWith('+')) digits = digits.slice(1);
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('20')) digits = digits.slice(2);
  if (digits.startsWith('0')) {
    // already local form
  } else if (digits.length === 10) {
    // 1012345678 -> 01012345678
    digits = `0${digits}`;
  }

  return MOBILE.test(digits) ? digits : null;
}

export function isValidEgyptianMobile(input: string): boolean {
  return normalizeEgyptianMobile(input) !== null;
}

/** 01012345678 -> 0101 234 5678, for display and for the courier's sheet */
export function formatEgyptianMobile(local: string): string {
  if (!MOBILE.test(local)) return local;
  return `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`;
}

/**
 * Account form: E.164, e.g. +201012345678.
 *
 * Accounts are keyed on this rather than the local form so the same person is one
 * row whether they typed 0101..., +20101... or 0020101..., and so an international
 * number would fit the column later without a migration.
 */
export function toE164(input: string): string | null {
  const local = normalizeEgyptianMobile(input);
  if (!local) return null;
  return `+20${local.slice(1)}`;
}

/** Back to the 11-digit local form the order flow and the courier use. */
export function fromE164(e164: string): string | null {
  const match = /^\+20(\d{10})$/.exec(String(e164 ?? '').trim());
  if (!match) return null;
  return normalizeEgyptianMobile(`0${match[1]}`);
}
