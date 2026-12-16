/**
 * The role guard, tested on its own so the answer does not depend on the views
 * or the database. The point of these cases is that the check happens on the
 * server for every request: a customer session never reaches a controller, and a
 * staff session is refused the routes that change the shop.
 */
import { describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import { requireRole } from '../src/middleware/auth.js';

function makeRes() {
  const res = {
    locals: { t: (key: string) => key },
    statusCode: 200,
    redirectTarget: '',
    rendered: '',
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    redirect(target: string) {
      this.redirectTarget = target;
      return this;
    },
    render(view: string) {
      this.rendered = view;
      return this;
    },
  };
  return res as unknown as Response & { statusCode: number; redirectTarget: string; rendered: string };
}

function makeReq(admin: { id: number; email: string; name: string; role: 'admin' | 'staff' } | undefined): Request {
  return {
    session: { admin },
    headers: {},
    cookies: {},
  } as unknown as Request;
}

describe('requireRole', () => {
  it('sends a session with no admin back to the login page', () => {
    const res = makeRes();
    const next = vi.fn() as unknown as NextFunction;

    requireRole('admin')(makeReq(undefined), res, next);

    expect(res.redirectTarget).toBe('/admin/login');
    expect(next).not.toHaveBeenCalled();
  });

  it('refuses a staff account on an admin-only route with 403', () => {
    const res = makeRes();
    const next = vi.fn() as unknown as NextFunction;

    requireRole('admin')(
      makeReq({ id: 2, email: 'staff@store-x.test', name: 'Staff', role: 'staff' }),
      res,
      next,
    );

    expect(res.statusCode).toBe(403);
    expect(res.rendered).toBe('errors/403');
    expect(next).not.toHaveBeenCalled();
  });

  it('lets an admin through', () => {
    const res = makeRes();
    const next = vi.fn() as unknown as NextFunction;

    requireRole('admin')(makeReq({ id: 1, email: 'admin@store-x.test', name: 'Admin', role: 'admin' }), res, next);

    expect(next).toHaveBeenCalledOnce();
    expect(res.statusCode).toBe(200);
  });

  it('lets staff through a route that only asks for staff', () => {
    const res = makeRes();
    const next = vi.fn() as unknown as NextFunction;

    requireRole('admin', 'staff')(
      makeReq({ id: 2, email: 'staff@store-x.test', name: 'Staff', role: 'staff' }),
      res,
      next,
    );

    expect(next).toHaveBeenCalledOnce();
  });
});
