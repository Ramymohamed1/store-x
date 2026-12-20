import type { Request, Response } from 'express';
import { listCategories, findCategoryBySlug } from '../models/category.model.js';
import {
  findProductBySlug,
  listBestSellers,
  listProducts,
  listProductsByIds,
  categoryFacets,
  type CategoryFacets,
  type FacetValue,
  type ProductSort,
  type ProductSummary,
} from '../models/product.model.js';
import { findGovernorateById, listGovernorates } from '../models/governorate.model.js';
import { getOrCreateCart, listCartItems } from '../models/cart.model.js';
import { computeTotals } from '../services/pricing.service.js';
import { buildPagination, parsePage } from '../lib/pagination.js';
import { IDENTITY_PRODUCTS, LEAD_PRODUCT_SLUG, PRODUCTS_PER_PAGE } from '../config/constants.js';
import { notFound } from '../lib/http-error.js';
import { cache, catalogKey } from '../lib/cache.js';
import { logger } from '../lib/logger.js';
import { hasReviewedProduct, listApprovedReviews, ratingSummaries, ratingSummary } from '../models/review.model.js';
import { hasBoughtProduct } from '../models/customer.model.js';
import { fromE164 } from '../lib/phone.js';
import { toPiastres } from '../lib/money.js';

function parseSort(value: unknown): ProductSort {
  if (value === 'price_asc' || value === 'price_desc' || value === 'popular') return value;
  return 'newest';
}

/**
 * A price window from the query string, written the way prices are written in
 * the shop ("250", "250.50"). Anything that is not a positive amount is treated
 * as "no bound", and a window that was typed backwards is read the right way
 * round rather than answered with nothing.
 */
export interface PriceFilter {
  minPiastres?: number;
  maxPiastres?: number;
  /** What the boxes show back, and what the next page keeps in its links. */
  minInput: string;
  maxInput: string;
  active: boolean;
}

function parsePriceFilter(query: Record<string, unknown>): PriceFilter {
  const read = (value: unknown): number | undefined => {
    if (typeof value !== 'string' || value.trim() === '') return undefined;
    const piastres = toPiastres(value);
    return piastres > 0 ? piastres : undefined;
  };
  let min = read(query.min);
  let max = read(query.max);
  if (min !== undefined && max !== undefined && min > max) [min, max] = [max, min];
  return {
    minPiastres: min,
    maxPiastres: max,
    minInput: min === undefined ? '' : String(min / 100),
    maxInput: max === undefined ? '' : String(max / 100),
    active: min !== undefined || max !== undefined,
  };
}

/** The query a pagination link has to carry so the window survives the page. */
function priceQuery(price: PriceFilter): string {
  const parts: string[] = [];
  if (price.minPiastres !== undefined) parts.push(`min=${price.minPiastres / 100}`);
  if (price.maxPiastres !== undefined) parts.push(`max=${price.maxPiastres / 100}`);
  return parts.length ? `&${parts.join('&')}` : '';
}

/** A size or colour picked from the filter row, only when the section offers it. */
function parseFacet(value: unknown, allowed: FacetValue[]): string {
  if (typeof value !== 'string') return '';
  return allowed.some((facet) => facet.key === value) ? value : '';
}

/**
 * The query a link carries so every other choice survives it: sort, the price
 * window, the garment filter and the search text. Undefined means "leave it out".
 */
function filterQuery(parts: {
  sort?: ProductSort;
  price?: PriceFilter;
  size?: string;
  color?: string;
  search?: string;
}): string {
  const search = new URLSearchParams();
  if (parts.search) search.set('q', parts.search);
  if (parts.sort && parts.sort !== 'newest') search.set('sort', parts.sort);
  if (parts.size) search.set('size', parts.size);
  if (parts.color) search.set('color', parts.color);
  if (parts.price?.minPiastres !== undefined) search.set('min', String(parts.price.minPiastres / 100));
  if (parts.price?.maxPiastres !== undefined) search.set('max', String(parts.price.maxPiastres / 100));
  const text = search.toString();
  return text ? `?${text}` : '';
}

/** What a pagination link appends to keep the garment filter on the next page. */
function garmentQuery(size: string, color: string): string {
  const parts: string[] = [];
  if (size) parts.push(`size=${encodeURIComponent(size)}`);
  if (color) parts.push(`color=${encodeURIComponent(color)}`);
  return parts.length ? `&${parts.join('&')}` : '';
}

export interface FilterLink {
  label: string;
  href: string;
  active: boolean;
  key: string;
}

/**
 * One row of filter chips as plain links. No script is involved, so it works
 * under the site's strict CSP, and the chosen value is in the URL where a
 * shopper can see it, bookmark it and share it.
 */
function filterRow(opts: {
  facets: FacetValue[];
  chosen: string;
  labelOf: (facet: FacetValue) => string;
  hrefFor: (value: string) => string;
  allLabel: string;
}): FilterLink[] {
  return [
    { label: opts.allLabel, href: opts.hrefFor(''), active: opts.chosen === '', key: '' },
    ...opts.facets.map((facet) => ({
      label: opts.labelOf(facet),
      href: opts.hrefFor(facet.key),
      active: opts.chosen === facet.key,
      key: facet.key,
    })),
  ];
}

/**
 * Catalogue reads are the hot path and change only when an admin edits
 * something, so they go through the cache with a short life and a version that
 * admin writes bump. A miss is the old code path; a cache failure is a miss.
 */
async function cached<T>(
  key: string,
  ttlSeconds: number,
  load: () => Promise<T>,
  /**
   * A cached value outlives the deploy that wrote it, so a payload whose shape
   * changed would be handed to the new code in the old shape. A hit that fails
   * this check is a miss, and gets replaced.
   */
  isValid?: (hit: unknown) => boolean,
): Promise<T> {
  try {
    const hit = await cache.get<T>(key);
    if (hit !== null && (!isValid || isValid(hit))) return hit;
  } catch (error) {
    logger.warn('cache read failed', error);
  }

  const value = await load();

  try {
    await cache.set(key, value, ttlSeconds);
  } catch (error) {
    logger.warn('cache write failed', error);
  }

  return value;
}

type HomeSection = { category: Awaited<ReturnType<typeof listCategories>>[number]; products: ProductSummary[] };
type IdentityProduct = { product: ProductSummary; place: string };
type HomePayload = { drop: ProductSummary | null; identity: IdentityProduct[]; sections: HomeSection[] };

export async function home(req: Request, res: Response): Promise<void> {
  // Five minutes: the rows are the same for every visitor and only move when
  // someone places an order or an admin edits the catalogue.
  const { drop, identity, sections } = await cached<HomePayload>(
    // The lead is part of the key: point LEAD_PRODUCT_SLUG at another product
    // and the next request builds a fresh payload instead of serving the old
    // lead out of the cache.
    await catalogKey(`home:${LEAD_PRODUCT_SLUG}`),
    300,
    async () => {
      const categories = await listCategories();

      // One shelf per category, in the shop's own order, four products each. A
      // category with nothing active in it is skipped rather than rendered empty.
      const sections: HomeSection[] = [];
      for (const category of categories) {
        const { items } = await listProducts({ categorySlug: category.slug, sort: 'newest', limit: 4, offset: 0 });
        if (items.length > 0) sections.push({ category, products: items });
      }

      // The drop is the product the page leads with. The slug lives in the
      // constants, so changing the lead is a one-line change there and nothing
      // in the view or the stylesheet has to know which product it is. If that
      // product is gone, the newest one leads rather than the page breaking.
      // The identity screen shows three products from three categories, in the
      // order and places the constants give them. A product that has gone is
      // skipped rather than leaving a hole, and the page still leads with the
      // first one that resolved.
      const identity: IdentityProduct[] = [];
      for (const entry of IDENTITY_PRODUCTS) {
        const product = await findProductBySlug(entry.slug);
        if (product) identity.push({ product, place: entry.place });
      }

      const newest = identity.length > 0 ? null : await listProducts({ sort: 'newest', limit: 1, offset: 0 });
      const drop = identity[0]?.product ?? newest?.items[0] ?? sections[0]?.products[0] ?? null;

      return { drop, identity, sections };
    },
    // This payload gained its shelves in the same deploy as this check: an entry
    // cached by the previous code has no sections and must not be rendered.
    (hit) => Array.isArray((hit as Partial<HomePayload> | null)?.sections) && Array.isArray((hit as Partial<HomePayload> | null)?.identity),
  );

  res.render('shop/home', {
    title: res.locals.t('nav.home'),
    drop,
    identity,
    sections,
    ratings: await ratingSummaries(sections.flatMap((section) => section.products.map((product) => product.id))),
  });
}

/**
 * Everything the filter bar in shop/products.ejs renders, built here so the
 * template never has to assemble a query string. `null` facets mean the page has
 * no garment axis (a search result), and the bar is simply not drawn.
 */
function filterLocals(opts: {
  res: Response;
  facets: CategoryFacets | null;
  size: string;
  color: string;
  sort: ProductSort;
  price: PriceFilter;
  basePath: string;
  searchQuery: string;
}): Record<string, unknown> {
  const { res, facets, size, color, sort, price, basePath, searchQuery } = opts;
  if (!facets) return { facets: null, sizeLinks: [], colorLinks: [], activeSize: '', activeColor: '' };

  const t = res.locals.t;
  const lang = res.locals.lang;
  const labelOf = (facet: FacetValue) => (lang === 'ar' ? facet.ar : facet.en);
  const hrefFor = (choice: { size?: string; color?: string }) =>
    basePath +
    filterQuery({
      search: searchQuery,
      sort,
      price,
      size: 'size' in choice ? choice.size : size,
      color: 'color' in choice ? choice.color : color,
    });

  return {
    facets,
    activeSize: size,
    activeColor: color,
    sizeLinks: filterRow({
      facets: facets.sizes,
      chosen: size,
      labelOf,
      hrefFor: (value) => hrefFor({ size: value }),
      allLabel: t('filter.allSizes'),
    }),
    colorLinks: filterRow({
      facets: facets.colors,
      chosen: color,
      labelOf,
      hrefFor: (value) => hrefFor({ color: value }),
      allLabel: t('filter.allColors'),
    }),
  };
}

/** Every product in the shop, with the same sort options as a category page. */
export async function allProducts(req: Request, res: Response): Promise<void> {
  const sort = parseSort(req.query.sort);
  const page = parsePage(req.query.page);
  const price = parsePriceFilter(req.query);
  const facets = await cached(await catalogKey('facets:all'), 120, () => categoryFacets(null));
  const size = parseFacet(req.query.size, facets.sizes);
  const color = parseFacet(req.query.color, facets.colors);
  const { items, total } = await cached(
    await catalogKey(
      `all:${sort}:${page}:${price.minPiastres ?? ''}-${price.maxPiastres ?? ''}:${size}:${color}`,
    ),
    60,
    () =>
      listProducts({
        sort,
        minPricePiastres: price.minPiastres,
        maxPricePiastres: price.maxPiastres,
        size: size || undefined,
        color: color || undefined,
        limit: PRODUCTS_PER_PAGE,
        offset: (page - 1) * PRODUCTS_PER_PAGE,
      }),
  );

  res.render('shop/products', {
    title: res.locals.t('nav.shop'),
    category: null,
    products: items,
    ratings: await ratingSummaries(items.map((product) => product.id)),
    pagination: buildPagination(total, page, PRODUCTS_PER_PAGE),
    sort,
    basePath: '/shop',
    searchQuery: '',
    price,
    priceQuery: priceQuery(price) + garmentQuery(size, color),
    ...filterLocals({ res, facets, size, color, sort, price, basePath: '/shop', searchQuery: '' }),
  });
}

export async function categoryPage(req: Request, res: Response): Promise<void> {
  const category = await findCategoryBySlug(String(req.params.slug));
  if (!category) throw notFound('Category not found');

  const sort = parseSort(req.query.sort);
  const page = parsePage(req.query.page);
  const price = parsePriceFilter(req.query);
  const facets = await cached(await catalogKey(`facets:${category.slug}`), 120, () =>
    categoryFacets(category.slug),
  );
  const size = parseFacet(req.query.size, facets.sizes);
  const color = parseFacet(req.query.color, facets.colors);
  const { items, total } = await cached(
    await catalogKey(
      `category:${category.slug}:${sort}:${page}:${price.minPiastres ?? ''}-${price.maxPiastres ?? ''}:${size}:${color}`,
    ),
    60,
    () =>
      listProducts({
        categorySlug: category.slug,
        sort,
        minPricePiastres: price.minPiastres,
        maxPricePiastres: price.maxPiastres,
        size: size || undefined,
        color: color || undefined,
        limit: PRODUCTS_PER_PAGE,
        offset: (page - 1) * PRODUCTS_PER_PAGE,
      }),
  );

  res.render('shop/products', {
    title: res.locals.lang === 'ar' ? category.nameAr : category.nameEn,
    category,
    products: items,
    ratings: await ratingSummaries(items.map((product) => product.id)),
    pagination: buildPagination(total, page, PRODUCTS_PER_PAGE),
    sort,
    basePath: `/c/${category.slug}`,
    price,
    priceQuery: priceQuery(price) + garmentQuery(size, color),
    ...filterLocals({
      res,
      facets,
      size,
      color,
      sort,
      price,
      basePath: `/c/${category.slug}`,
      searchQuery: '',
    }),
  });
}

export async function searchPage(req: Request, res: Response): Promise<void> {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const sort = parseSort(req.query.sort);
  const page = parsePage(req.query.page);
  const { items, total } = query
    ? await listProducts({ search: query, sort, limit: PRODUCTS_PER_PAGE, offset: (page - 1) * PRODUCTS_PER_PAGE })
    : { items: [], total: 0 };

  res.render('shop/products', {
    title: `${res.locals.t('common.search')}: ${query}`,
    category: null,
    products: items,
    pagination: buildPagination(total, page, PRODUCTS_PER_PAGE),
    sort,
    basePath: '/search',
    searchQuery: query,
    price: { minInput: '', maxInput: '', active: false },
    priceQuery: '',
  });
}

export async function productPage(req: Request, res: Response): Promise<void> {
  const slug = String(req.params.slug);
  const product = await cached(await catalogKey(`product:${slug}`), 60, () => findProductBySlug(slug));
  if (!product) throw notFound('Product not found');

  const sellable = product.variants.filter((variant) => variant.isActive);
  const [reviews, rating] = await Promise.all([listApprovedReviews(product.id), ratingSummary(product.id)]);

  // Who is allowed to rate this page. The public average stays visible to
  // everyone; the star control is for an account with an order that contains the
  // product, and the POST behind it checks the same thing again.
  const customer = req.session.customer ?? null;
  let reviewState: { signedIn: boolean; canReview: boolean; alreadyReviewed: boolean } = {
    signedIn: Boolean(customer),
    canReview: false,
    alreadyReviewed: false,
  };
  if (customer) {
    const [bought, reviewed] = await Promise.all([
      hasBoughtProduct({
        customerId: customer.id,
        phoneLocal: fromE164(customer.phone) ?? '',
        productId: product.id,
        productSlug: product.slug,
      }),
      hasReviewedProduct(customer.id, product.id),
    ]);
    reviewState = { signedIn: true, canReview: bought && !reviewed, alreadyReviewed: reviewed };
  }

  res.render('shop/product', {
    title: res.locals.lang === 'ar' ? product.nameAr : product.nameEn,
    product,
    variants: sellable,
    reviews,
    rating,
    reviewState,
  });
}

/**
 * Live shipping preview for the checkout page. The browser asks, the server
 * answers from the same pricing function the order will use, so the number shown
 * is the number charged.
 */
export async function shippingQuote(req: Request, res: Response): Promise<void> {
  const governorateId = Number(req.query.governorate);
  const cartId = await getOrCreateCart(req.sessionID);
  const items = await listCartItems(cartId);
  const governorate = Number.isFinite(governorateId) ? await findGovernorateById(governorateId) : null;

  const totals = computeTotals(
    items.map((item) => ({ unitPricePiastres: item.unitPricePiastres, qty: item.qty })),
    governorate?.shippingPiastres ?? 0,
  );

  res.json({
    ok: Boolean(governorate),
    codAvailable: governorate?.codAvailable ?? false,
    governorate: governorate
      ? { id: governorate.id, name: res.locals.lang === 'ar' ? governorate.nameAr : governorate.nameEn }
      : null,
    subtotalPiastres: totals.subtotalPiastres,
    shippingPiastres: governorate ? totals.shippingPiastres : null,
    totalPiastres: governorate ? totals.totalPiastres : null,
    freeShipping: totals.freeShipping,
    governorateCount: (await listGovernorates()).length,
  });
}
