import { Router } from 'express';
import * as auth from '../controllers/auth.controller.js';
import * as dashboard from '../controllers/admin/dashboard.controller.js';
import * as orders from '../controllers/admin/orders.controller.js';
import * as products from '../controllers/admin/products.controller.js';
import { asyncHandler } from '../lib/async-handler.js';
import { requireAdmin, redirectIfSignedIn } from '../middleware/auth.js';
import { loginKey, rateLimit } from '../middleware/rate-limit.js';

export const adminRouter = Router();

// Five attempts per IP+email per quarter of an hour: enough for a typo, useless
// for guessing.
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 5, key: loginKey });

adminRouter.get('/login', redirectIfSignedIn, auth.loginForm);
adminRouter.post('/login', loginLimiter, asyncHandler(auth.login));
adminRouter.post('/logout', auth.logout);

adminRouter.use(requireAdmin);

adminRouter.get('/', asyncHandler(dashboard.dashboard));

adminRouter.get('/orders', asyncHandler(orders.orderList));
adminRouter.get('/orders/:id', asyncHandler(orders.orderDetail));
adminRouter.post('/orders/:id/status', asyncHandler(orders.updateOrderStatus));

adminRouter.get('/products', asyncHandler(products.productList));
adminRouter.get('/products/new', asyncHandler(products.newProductForm));
adminRouter.post('/products', asyncHandler(products.createProductAction));
adminRouter.get('/products/:id/edit', asyncHandler(products.editProductForm));
adminRouter.post('/products/:id', asyncHandler(products.updateProductAction));
adminRouter.post('/products/:id/variants', asyncHandler(products.addVariantAction));
adminRouter.post('/products/:id/variants/:variantId', asyncHandler(products.updateVariantAction));
