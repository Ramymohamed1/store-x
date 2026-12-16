import type { Request, Response } from 'express';
import { listCategories, findCategoryBySlug } from '../models/category.model.js';
import { findProductBySlug, listFeaturedProducts, listProducts, type ProductSort } from '../models/product.model.js';
import { findGovernorateById, listGovernorates } from '../models/governorate.model.js';
import { getOrCreateCart, listCartItems } from '../models/cart.model.js';
import { computeTotals } from '../services/pricing.service.js';
import { buildPagination, parsePage } from '../lib/pagination.js';
import { PRODUCTS_PER_PAGE } from '../config/constants.js';
import { notFound } from '../lib/http-error.js';

function parseSort(value: unknown): ProductSort {
  if (value === 'price_asc' || value === 'price_desc') return value;
  return 'newest';
}

export async function home(req: Request, res: Response): Promise<void> {
  const [categories, featured] = await Promise.all([listCategories(), listFeaturedProducts(4)]);
  res.render('shop/home', {
    title: res.locals.t('nav.home'),
    categories,
    featured,
  });
}

export async function categoryPage(req: Request, res: Response): Promise<void> {
  const category = await findCategoryBySlug(String(req.params.slug));
  if (!category) throw notFound('Category not found');

  const sort = parseSort(req.query.sort);
  const page = parsePage(req.query.page);
  const { items, total } = await listProducts({
    categorySlug: category.slug,
    sort,
    limit: PRODUCTS_PER_PAGE,
    offset: (page - 1) * PRODUCTS_PER_PAGE,
  });

  res.render('shop/products', {
    title: res.locals.lang === 'ar' ? category.nameAr : category.nameEn,
    category,
    products: items,
    pagination: buildPagination(total, page, PRODUCTS_PER_PAGE),
    sort,
    basePath: `/c/${category.slug}`,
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
  });
}

export async function productPage(req: Request, res: Response): Promise<void> {
  const product = await findProductBySlug(String(req.params.slug));
  if (!product) throw notFound('Product not found');

  const sellable = product.variants.filter((variant) => variant.isActive);
  res.render('shop/product', {
    title: res.locals.lang === 'ar' ? product.nameAr : product.nameEn,
    product,
    variants: sellable,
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
