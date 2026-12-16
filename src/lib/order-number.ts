import { randomInt } from 'node:crypto';

// No 0/O/1/I/L: this number gets read out loud over the phone to a courier.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/** SX-261216-7QK4 : sortable by day, short enough to dictate. */
export function generateOrderNumber(now: Date = new Date()): string {
  const yy = String(now.getFullYear()).slice(2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  let suffix = '';
  for (let i = 0; i < 4; i += 1) suffix += ALPHABET[randomInt(ALPHABET.length)];
  return `SX-${yy}${mm}${dd}-${suffix}`;
}
