/**
 * All money in this codebase is an integer number of piastres (1 EGP = 100 piastres).
 * Floats are never used for money: 0.1 + 0.2 !== 0.3, and an order total that is one
 * piastre off is a bug a customer will notice at the door.
 */

export const PIASTRES_PER_EGP = 100;

export type Lang = 'ar' | 'en';

const grouped = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const groupedWhole = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
});

/** 129900 -> "1,299.00 ج.م" */
export function formatEGP(piastres: number, lang: Lang = 'ar'): string {
  const amount = grouped.format(piastres / PIASTRES_PER_EGP);
  return lang === 'ar' ? `${amount} ج.م` : `EGP ${amount}`;
}

/** 129900 -> "1,299 ج.م" (drops ".00" for price tags, keeps it when it matters) */
export function formatEGPCompact(piastres: number, lang: Lang = 'ar'): string {
  const whole = piastres % PIASTRES_PER_EGP === 0;
  const amount = whole
    ? groupedWhole.format(piastres / PIASTRES_PER_EGP)
    : grouped.format(piastres / PIASTRES_PER_EGP);
  return lang === 'ar' ? `${amount} ج.م` : `EGP ${amount}`;
}

/** 1299.5 EGP (from a form or a spreadsheet) -> 129950 piastres */
export function toPiastres(egp: number | string): number {
  const value = typeof egp === 'string' ? Number(egp.replace(/[^\d.-]/g, '')) : egp;
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * PIASTRES_PER_EGP);
}

/** piastres -> "1299.50", the shape a number input expects */
export function toEgpInput(piastres: number): string {
  return (piastres / PIASTRES_PER_EGP).toFixed(2);
}
