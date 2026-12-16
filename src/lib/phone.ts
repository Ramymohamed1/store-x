/**
 * Egyptian mobile numbers.
 *
 * Accepted on input: 01012345678, 0101 234 5678, +201012345678, 00201012345678,
 * 201012345678. Stored: 11 digits, always starting with 01.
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
