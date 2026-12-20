import { env } from '../config/env.js';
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
export const ADMIN_CUSTOMERS_PER_PAGE = 25;

export const CURRENCY_AR = 'ج.م';
export const CURRENCY_EN = 'EGP';

/**
 * The three products the identity screen shows, in the order they arrive, each
 * with the place it takes on the screen. Three, from three different categories,
 * on purpose: the shop shows its range before it sells anything. All three need
 * a clean cut-out, which is why the white hoodie is not here.
 *
 * The first one is also the product the page leads with further down.
 */
export const IDENTITY_PRODUCTS =
  env.STORE_PROFILE === 'clothing'
    ? ([
        // The garment the shop opens on, then two that say "we sell clothes" at a
        // glance: a dress and a pair of jeans, not accessories.
        { slug: 'dress-floral', place: 'centre' },
        { slug: 'blazer-brown', place: 'upper' },
        { slug: 'jeans-slim', place: 'lower' },
      ] as const)
    : ([
        { slug: 'denim-jacket', place: 'centre' },
        { slug: 'wireless-earbuds', place: 'upper' },
        { slug: 'leather-loafers', place: 'lower' },
      ] as const);

/**
 * The product the home page leads with, by slug. It is the first thing that
 * arrives when the identity screen opens, so it has to be something the shop
 * has a clean cut-out for; a product without one still leads, but it leads with
 * its photograph. Changing this line is the whole job of changing the lead: no
 * template or stylesheet knows the name.
 */
export const LEAD_PRODUCT_SLUG = IDENTITY_PRODUCTS[0].slug;
