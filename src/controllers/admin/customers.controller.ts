import type { Request, Response } from 'express';
import { listCustomers } from '../../models/customer.model.js';
import { buildPagination, parsePage } from '../../lib/pagination.js';
import { ADMIN_CUSTOMERS_PER_PAGE } from '../../config/constants.js';

export async function customerList(req: Request, res: Response): Promise<void> {
  const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const page = parsePage(req.query.page);

  const { items, total } = await listCustomers({
    search,
    limit: ADMIN_CUSTOMERS_PER_PAGE,
    offset: (page - 1) * ADMIN_CUSTOMERS_PER_PAGE,
  });

  res.render('admin/customers/index', {
    title: res.locals.t('admin.customers'),
    customers: items,
    search,
    pagination: buildPagination(total, page, ADMIN_CUSTOMERS_PER_PAGE),
  });
}
