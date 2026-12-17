import type { Request, Response } from 'express';
import {
  countCategoryProducts,
  createCategory,
  deleteCategory,
  findCategoryById,
  listCategories,
  slugExists,
  updateCategory,
  type Category,
} from '../../models/category.model.js';
import { categoryEcho, categorySchema } from '../../validators/category.validator.js';
import { fieldErrors } from '../../validators/errors.js';
import { setFlash } from '../../middleware/flash.js';
import { notFound } from '../../lib/http-error.js';
import { invalidateCatalog } from '../../lib/cache.js';

/** What the form shows for an existing row. */
function formOf(category: Category) {
  return {
    slug: category.slug,
    nameAr: category.nameAr,
    nameEn: category.nameEn,
    sortOrder: String(category.sortOrder),
  };
}

export async function categoryList(req: Request, res: Response): Promise<void> {
  const categories = await listCategories();
  res.render('admin/categories/index', { title: res.locals.t('admin.categories'), categories });
}

export async function newCategoryForm(req: Request, res: Response): Promise<void> {
  res.render('admin/categories/form', {
    title: res.locals.t('admin.newCategory'),
    mode: 'create',
    category: null,
    values: { slug: '', nameAr: '', nameEn: '', sortOrder: '0' },
    errors: {},
  });
}

export async function createCategoryAction(req: Request, res: Response): Promise<void> {
  const parsed = categorySchema.safeParse(req.body);
  const values = categoryEcho(req.body as Record<string, unknown>);

  if (!parsed.success) {
    res.status(422).render('admin/categories/form', {
      title: res.locals.t('admin.newCategory'),
      mode: 'create',
      category: null,
      values,
      errors: fieldErrors(parsed.error),
    });
    return;
  }

  if (await slugExists(parsed.data.slug)) {
    res.status(422).render('admin/categories/form', {
      title: res.locals.t('admin.newCategory'),
      mode: 'create',
      category: null,
      values,
      errors: { slug: 'validation.categorySlugTaken' },
    });
    return;
  }

  await createCategory(parsed.data);
  await invalidateCatalog();
  setFlash(req, { type: 'success', text: res.locals.t('admin.categorySaved') });
  res.redirect('/admin/categories');
}

export async function editCategoryForm(req: Request, res: Response): Promise<void> {
  const category = await findCategoryById(Number(req.params.id));
  if (!category) throw notFound('Category not found');

  res.render('admin/categories/form', {
    title: res.locals.t('admin.editCategory'),
    mode: 'edit',
    category,
    productCount: await countCategoryProducts(category.id),
    values: formOf(category),
    errors: {},
  });
}

export async function updateCategoryAction(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const category = await findCategoryById(id);
  if (!category) throw notFound('Category not found');

  const parsed = categorySchema.safeParse(req.body);
  const values = categoryEcho(req.body as Record<string, unknown>);

  if (!parsed.success) {
    res.status(422).render('admin/categories/form', {
      title: res.locals.t('admin.editCategory'),
      mode: 'edit',
      category,
      productCount: await countCategoryProducts(id),
      values,
      errors: fieldErrors(parsed.error),
    });
    return;
  }

  if (await slugExists(parsed.data.slug, id)) {
    res.status(422).render('admin/categories/form', {
      title: res.locals.t('admin.editCategory'),
      mode: 'edit',
      category,
      productCount: await countCategoryProducts(id),
      values,
      errors: { slug: 'validation.categorySlugTaken' },
    });
    return;
  }

  await updateCategory(id, parsed.data);
  await invalidateCatalog();
  setFlash(req, { type: 'success', text: res.locals.t('admin.categorySaved') });
  res.redirect('/admin/categories');
}

export async function deleteCategoryAction(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const category = await findCategoryById(id);
  if (!category) throw notFound('Category not found');

  // A category that still holds products is refused rather than emptied: the
  // products are the shop's stock, and losing them is not what "delete the
  // shelf" means.
  if ((await countCategoryProducts(id)) > 0) {
    setFlash(req, { type: 'error', text: res.locals.t('admin.categoryInUse') });
    res.redirect(`/admin/categories/${id}/edit`);
    return;
  }

  await deleteCategory(id);
  await invalidateCatalog();
  setFlash(req, { type: 'success', text: res.locals.t('admin.categoryDeleted') });
  res.redirect('/admin/categories');
}
