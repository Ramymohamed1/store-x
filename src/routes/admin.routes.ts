import { Router } from 'express';
import * as auth from '../controllers/auth.controller.js';
import * as dashboard from '../controllers/admin/dashboard.controller.js';
import * as orders from '../controllers/admin/orders.controller.js';
import * as products from '../controllers/admin/products.controller.js';
import * as reviews from '../controllers/admin/reviews.controller.js';
import * as coupons from '../controllers/admin/coupons.controller.js';
import * as categories from '../controllers/admin/categories.controller.js';
import * as customers from '../controllers/admin/customers.controller.js';
import { asyncHandler } from '../lib/async-handler.js';
import { requireAdmin, requireRole, redirectIfSignedIn } from '../middleware/auth.js';
import { adminAccountKey, loginKey, rateLimit } from '../middleware/rate-limit.js';
import { multipartBody } from '../middleware/upload.js';
import { csrfProtection } from '../middleware/csrf.js';
import { attachLocals } from '../middleware/locals.js';

/**
 * The one route that takes a file, mounted ahead of the app's CSRF check.
 *
 * A multipart body has to be read before the token inside it can be compared, so
 * this route carries its own CSRF check after the body is parsed. It sits after
 * requireAdmin on purpose: an unauthenticated request is turned away before a
 * single byte of its body is buffered, which is what the app-wide parser used to
 * do for anyone who asked.
 */
export const adminUploadRouter = Router();
adminUploadRouter.post(
  '/admin/products/:id/image',
  requireAdmin,
  requireRole('admin'),
  asyncHandler(attachLocals),
  multipartBody,
  csrfProtection,
  asyncHandler(products.uploadProductImageAction),
);

export const adminRouter = Router();

// Five attempts per IP+email per quarter of an hour: enough for a typo, useless
// for guessing.
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 5, key: loginKey });
// And on the account alone, from any address, so one machine cannot be used to
// lock the owner out of his own back office.
const loginAccountLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 15, key: adminAccountKey });

adminRouter.get('/login', redirectIfSignedIn, auth.loginForm);
adminRouter.post('/login', loginLimiter, loginAccountLimiter, asyncHandler(auth.login));
adminRouter.post('/logout', auth.logout);

adminRouter.use(requireAdmin);

// Reading the shop is staff work. Changing it is not.
const adminOnly = requireRole('admin');


adminRouter.get('/', asyncHandler(dashboard.dashboard));

adminRouter.get('/orders', asyncHandler(orders.orderList));
adminRouter.get('/orders/:id', asyncHandler(orders.orderDetail));
adminRouter.post('/orders/:id/status', adminOnly, asyncHandler(orders.updateOrderStatus));

adminRouter.get('/reviews', asyncHandler(reviews.reviewList));
adminRouter.post('/reviews/:id', adminOnly, asyncHandler(reviews.moderate));

adminRouter.get('/coupons', asyncHandler(coupons.couponList));
adminRouter.get('/coupons/new', asyncHandler(coupons.newCouponForm));
adminRouter.post('/coupons', adminOnly, asyncHandler(coupons.createCouponAction));
adminRouter.get('/coupons/:id/edit', asyncHandler(coupons.editCouponForm));
adminRouter.post('/coupons/:id', adminOnly, asyncHandler(coupons.updateCouponAction));
adminRouter.post('/coupons/:id/toggle', adminOnly, asyncHandler(coupons.toggleCouponAction));

adminRouter.get('/customers', asyncHandler(customers.customerList));

adminRouter.get('/categories', asyncHandler(categories.categoryList));
adminRouter.get('/categories/new', asyncHandler(categories.newCategoryForm));
adminRouter.post('/categories', adminOnly, asyncHandler(categories.createCategoryAction));
adminRouter.get('/categories/:id/edit', asyncHandler(categories.editCategoryForm));
adminRouter.post('/categories/:id', adminOnly, asyncHandler(categories.updateCategoryAction));
adminRouter.post('/categories/:id/delete', adminOnly, asyncHandler(categories.deleteCategoryAction));

adminRouter.get('/products', asyncHandler(products.productList));
adminRouter.get('/products/new', asyncHandler(products.newProductForm));
adminRouter.post('/products', adminOnly, asyncHandler(products.createProductAction));
adminRouter.get('/products/:id/edit', asyncHandler(products.editProductForm));
adminRouter.post('/products/:id', adminOnly, asyncHandler(products.updateProductAction));
adminRouter.post('/products/:id/delete', adminOnly, asyncHandler(products.deleteProductAction));
adminRouter.post('/products/:id/variants', adminOnly, asyncHandler(products.addVariantAction));
adminRouter.post('/products/:id/variants/:variantId', adminOnly, asyncHandler(products.updateVariantAction));
