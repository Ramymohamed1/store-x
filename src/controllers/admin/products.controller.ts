import type { Request, Response } from 'express';
import {
  createProduct,
  createVariant,
  findProductById,
  listProducts,
  skuExists,
  slugExists,
  updateProduct,
  updateVariant,
} from '../../models/product.model.js';
import { listCategories } from '../../models/category.model.js';
import { productSchema, variantSchema, variantStockSchema } from '../../validators/product.validator.js';
import { fieldErrors } from '../../validators/errors.js';
import { setFlash } from '../../middleware/flash.js';
import { toPiastres } from '../../lib/money.js';
import { notFound } from '../../lib/http-error.js'
import { invalidateCatalog } from '../../lib/cache.js';
import { buildPagination, parsePage } from '../../lib/pagination.js';

const PER_PAGE = 30;
const PLACEHOLDER = '/img/products/placeholder.jpg';

function text(raw: Record<string, unknown>, key: string, fallback = ''): string {
  const value = raw[key];
  return typeof value === 'string' ? value : fallback;
}

function checked(raw: Record<string, unknown>, key: string): boolean {
  return raw[key] === 'on' || raw[key] === 'true';
}

function productEcho(raw: Record<string, unknown>) {
  return {
    slug: text(raw, 'slug'),
    nameAr: text(raw, 'nameAr'),
    nameEn: text(raw, 'nameEn'),
    shortAr: text(raw, 'shortAr'),
    shortEn: text(raw, 'shortEn'),
    descriptionAr: text(raw, 'descriptionAr'),
    descriptionEn: text(raw, 'descriptionEn'),
    categoryId: text(raw, 'categoryId'),
    imagePath: text(raw, 'imagePath', PLACEHOLDER),
    isActive: checked(raw, 'isActive'),
    isFeatured: checked(raw, 'isFeatured'),
  };
}

export async function productList(req: Request, res: Response): Promise<void> {
  const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const page = parsePage(req.query.page);
  const { items, total } = await listProducts({
    includeInactive: true,
    search,
    limit: PER_PAGE,
    offset: (page - 1) * PER_PAGE,
  });

  res.render('admin/products/index', {
    title: res.locals.t('admin.products'),
    products: items,
    search,
    pagination: buildPagination(total, page, PER_PAGE),
  });
}

export async function newProductForm(req: Request, res: Response): Promise<void> {
  const categories = await listCategories();
  res.render('admin/products/form', {
    title: res.locals.t('admin.newProduct'),
    mode: 'create',
    product: null,
    categories,
    values: {
      slug: '',
      nameAr: '',
      nameEn: '',
      shortAr: '',
      shortEn: '',
      descriptionAr: '',
      descriptionEn: '',
      categoryId: String(categories[0]?.id ?? ''),
      imagePath: PLACEHOLDER,
      isActive: true,
      isFeatured: false,
    },
    errors: {},
    variantErrors: {},
  });
}

export async function createProductAction(req: Request, res: Response): Promise<void> {
  const categories = await listCategories();
  const parsed = productSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(422).render('admin/products/form', {
      title: res.locals.t('admin.newProduct'),
      mode: 'create',
      product: null,
      categories,
      values: productEcho(req.body as Record<string, unknown>),
      errors: fieldErrors(parsed.error),
      variantErrors: {},
    });
    return;
  }

  if (await slugExists(parsed.data.slug)) {
    res.status(422).render('admin/products/form', {
      title: res.locals.t('admin.newProduct'),
      mode: 'create',
      product: null,
      categories,
      values: productEcho(req.body as Record<string, unknown>),
      errors: { slug: 'validation.slug' },
      variantErrors: {},
    });
    return;
  }

  const id = await createProduct({
    categoryId: parsed.data.categoryId,
    slug: parsed.data.slug,
    nameAr: parsed.data.nameAr,
    nameEn: parsed.data.nameEn,
    shortAr: parsed.data.shortAr,
    shortEn: parsed.data.shortEn,
    descriptionAr: parsed.data.descriptionAr,
    descriptionEn: parsed.data.descriptionEn,
    imagePath: parsed.data.imagePath || PLACEHOLDER,
    isActive: parsed.data.isActive,
    isFeatured: parsed.data.isFeatured,
  });

  await invalidateCatalog();

  setFlash(req, { type: 'success', text: res.locals.t('admin.productSaved') });
  // Straight to the variant editor: a product with no variant cannot be sold.
  res.redirect(`/admin/products/${id}/edit`);
}

function valuesFromProduct(product: {
  slug: string; nameAr: string; nameEn: string; shortAr: string; shortEn: string;
  descriptionAr: string; descriptionEn: string; categoryId: number; imagePath: string;
  isActive: boolean; isFeatured: boolean;
}) {
  return {
    slug: product.slug,
    nameAr: product.nameAr,
    nameEn: product.nameEn,
    shortAr: product.shortAr,
    shortEn: product.shortEn,
    descriptionAr: product.descriptionAr,
    descriptionEn: product.descriptionEn,
    categoryId: String(product.categoryId),
    imagePath: product.imagePath,
    isActive: product.isActive,
    isFeatured: product.isFeatured,
  };
}

export async function editProductForm(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const product = Number.isFinite(id) ? await findProductById(id) : null;
  if (!product) throw notFound('Product not found');

  const categories = await listCategories();
  res.render('admin/products/form', {
    title: res.locals.t('admin.editProduct'),
    mode: 'edit',
    product,
    categories,
    values: valuesFromProduct(product),
    errors: {},
    variantErrors: {},
  });
}

export async function updateProductAction(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const product = Number.isFinite(id) ? await findProductById(id) : null;
  if (!product) throw notFound('Product not found');

  const categories = await listCategories();
  const parsed = productSchema.safeParse(req.body);

  if (!parsed.success || (await slugExists(parsed.success ? parsed.data.slug : '', id))) {
    res.status(422).render('admin/products/form', {
      title: res.locals.t('admin.editProduct'),
      mode: 'edit',
      product,
      categories,
      values: productEcho(req.body as Record<string, unknown>),
      errors: parsed.success ? { slug: 'validation.slug' } : fieldErrors(parsed.error),
      variantErrors: {},
    });
    return;
  }

  await updateProduct(id, {
    categoryId: parsed.data.categoryId,
    slug: parsed.data.slug,
    nameAr: parsed.data.nameAr,
    nameEn: parsed.data.nameEn,
    shortAr: parsed.data.shortAr,
    shortEn: parsed.data.shortEn,
    descriptionAr: parsed.data.descriptionAr,
    descriptionEn: parsed.data.descriptionEn,
    imagePath: parsed.data.imagePath || PLACEHOLDER,
    isActive: parsed.data.isActive,
    isFeatured: parsed.data.isFeatured,
  });

  await invalidateCatalog();

  setFlash(req, { type: 'success', text: res.locals.t('admin.productSaved') });
  res.redirect(`/admin/products/${id}/edit`);
}

export async function addVariantAction(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const product = Number.isFinite(id) ? await findProductById(id) : null;
  if (!product) throw notFound('Product not found');

  const parsed = variantSchema.safeParse(req.body);
  const duplicateSku = parsed.success ? await skuExists(parsed.data.sku) : false;

  if (!parsed.success || duplicateSku) {
    res.status(422).render('admin/products/form', {
      title: res.locals.t('admin.editProduct'),
      mode: 'edit',
      product,
      categories: await listCategories(),
      values: valuesFromProduct(product),
      errors: {},
      variantErrors: parsed.success ? { sku: 'validation.sku' } : fieldErrors(parsed.error),
    });
    return;
  }

  await createVariant({
    productId: id,
    sku: parsed.data.sku,
    labelAr: parsed.data.labelAr,
    labelEn: parsed.data.labelEn,
    pricePiastres: toPiastres(parsed.data.priceEgp),
    stockQty: parsed.data.stockQty,
  });

  await invalidateCatalog();

  setFlash(req, { type: 'success', text: res.locals.t('admin.variantAdded') });
  res.redirect(`/admin/products/${id}/edit`);
}

export async function updateVariantAction(req: Request, res: Response): Promise<void> {
  const productId = Number(req.params.id);
  const variantId = Number(req.params.variantId);
  const parsed = variantStockSchema.safeParse(req.body);

  if (!Number.isFinite(productId) || !Number.isFinite(variantId) || !parsed.success) {
    setFlash(req, { type: 'error', text: res.locals.t('validation.stock') });
    res.redirect(`/admin/products/${productId}/edit`);
    return;
  }

  await updateVariant(variantId, {
    labelAr: parsed.data.labelAr,
    labelEn: parsed.data.labelEn,
    pricePiastres: toPiastres(parsed.data.priceEgp),
    stockQty: parsed.data.stockQty,
    isActive: parsed.data.isActive,
  });

  await invalidateCatalog();

  setFlash(req, { type: 'success', text: res.locals.t('admin.stockUpdated') });
  res.redirect(`/admin/products/${productId}/edit`);
}
