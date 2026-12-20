import type { Request, Response } from 'express';
import { findOrderById, listOrders, ORDER_STATUSES, type OrderStatus } from '../../models/order.model.js';
import { changeOrderStatus, nextStatuses } from '../../services/order.service.js';
import { statusChangeSchema } from '../../validators/auth.validator.js';
import { buildPagination, parsePage } from '../../lib/pagination.js';
import { ADMIN_ORDERS_PER_PAGE } from '../../config/constants.js';
import { setFlash } from '../../middleware/flash.js';
import { notFound } from '../../lib/http-error.js'
import { invalidateCatalog } from '../../lib/cache.js';
import { variantStock } from '../../models/product.model.js';
import { customerWhatsAppLink } from '../../services/whatsapp.service.js';

function parseStatus(value: unknown): OrderStatus | 'all' {
  return ORDER_STATUSES.includes(value as OrderStatus) ? (value as OrderStatus) : 'all';
}

export async function orderList(req: Request, res: Response): Promise<void> {
  const status = parseStatus(req.query.status);
  const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const page = parsePage(req.query.page);

  const { items, total } = await listOrders({
    status,
    search,
    limit: ADMIN_ORDERS_PER_PAGE,
    offset: (page - 1) * ADMIN_ORDERS_PER_PAGE,
  });

  res.render('admin/orders/index', {
    title: res.locals.t('admin.orders'),
    orders: items,
    status,
    search,
    statuses: ORDER_STATUSES,
    pagination: buildPagination(total, page, ADMIN_ORDERS_PER_PAGE),
  });
}

export async function orderDetail(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const order = Number.isFinite(id) ? await findOrderById(id) : null;
  if (!order) throw notFound('Order not found');

  const stock = await variantStock(
    order.items.map((item) => item.variantId).filter((id): id is number => id !== null),
  );

  res.render('admin/orders/show', {
    title: order.orderNumber,
    order,
    allowed: nextStatuses(order.status),
    stock,
    waLink: customerWhatsAppLink(order),
  });
}

export async function updateOrderStatus(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const parsed = statusChangeSchema.safeParse(req.body);

  if (!Number.isFinite(id) || !parsed.success) {
    setFlash(req, { type: 'error', text: res.locals.t('validation.required') });
    res.redirect(`/admin/orders/${id}`);
    return;
  }

  await changeOrderStatus(id, {
    status: parsed.data.status,
    note: parsed.data.note ?? '',
    actor: req.session.admin?.email ?? 'admin',
  });

  await invalidateCatalog();

  setFlash(req, { type: 'success', text: res.locals.t('admin.statusUpdated') });
  res.redirect(`/admin/orders/${id}`);
}
