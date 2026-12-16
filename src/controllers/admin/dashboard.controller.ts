import type { Request, Response } from 'express';
import { dashboardStats, listLowStock, listOrders, listTopProducts } from '../../models/order.model.js';
import { LOW_STOCK_THRESHOLD } from '../../config/constants.js';

export async function dashboard(req: Request, res: Response): Promise<void> {
  const [stats, recent, lowStock, topProducts] = await Promise.all([
    dashboardStats(LOW_STOCK_THRESHOLD),
    listOrders({ limit: 6, offset: 0 }),
    listLowStock(LOW_STOCK_THRESHOLD),
    listTopProducts(5),
  ]);

  res.render('admin/dashboard', {
    title: res.locals.t('admin.dashboard'),
    stats,
    recentOrders: recent.items,
    lowStock,
    topProducts,
  });
}
