/**
 * Business constants that are the same for every store. Anything a shop owner
 * would want to change per-store lives in the database instead (shipping rates
 * are per governorate, for example).
 */

/** Orders at or above this subtotal ship free. 1,500 EGP. */
export const FREE_SHIPPING_THRESHOLD_PIASTRES = 150_000;

/** A cart line cannot exceed this, so one typo cannot empty the shelf. */
export const MAX_QTY_PER_LINE = 10;

/** Below this, the admin dashboard flags the variant as low stock. */
export const LOW_STOCK_THRESHOLD = 5;

export const PRODUCTS_PER_PAGE = 9;
export const ADMIN_ORDERS_PER_PAGE = 20;

export const CURRENCY_AR = 'ج.م';
export const CURRENCY_EN = 'EGP';

/**
 * The product the home page leads with, by slug. It is the first thing that
 * arrives when the identity screen opens, so it has to be something the shop
 * has a clean cut-out for; a product without one still leads, but it leads with
 * its photograph. Changing this line is the whole job of changing the lead: no
 * template or stylesheet knows the name.
 */
export const LEAD_PRODUCT_SLUG = 'denim-jacket';
