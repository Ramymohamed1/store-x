import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Express } from 'express';
import { shopRouter } from './routes/shop.routes.js';
import { adminRouter } from './routes/admin.routes.js';
import { sessionMiddleware } from './middleware/session.js';
import { csrfProtection } from './middleware/csrf.js';
import { flashMessages } from './middleware/flash.js';
import { attachLocals } from './middleware/locals.js';
import { securityHeaders } from './middleware/security.js';
import { notFoundHandler } from './middleware/not-found.js';
import { errorHandler } from './middleware/error-handler.js';
import { asyncHandler } from './lib/async-handler.js';
import { pool } from './db/pool.js';
import { logger } from './lib/logger.js';

const here = path.dirname(fileURLToPath(import.meta.url));
// Works both from src/ (tsx) and dist/ (compiled): both sit one level under the root.
export const projectRoot = path.resolve(here, '..');

export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('view engine', 'ejs');
  app.set('views', path.join(projectRoot, 'views'));
  app.set('trust proxy', 1);

  app.use(securityHeaders);
  app.use(express.static(path.join(projectRoot, 'public'), { maxAge: '7d' }));
  // Server-rendered forms only, so nothing nested and no JSON bodies to parse here.
  // Health check sits before the session and CSRF layers so a monitor does not
  // create a session row or need a token, and so it answers when the rest cannot.
  app.get(
    '/health',
    asyncHandler(async (_req, res) => {
      const startedAt = Date.now();
      let database: 'up' | 'down' = 'down';
      try {
        await pool.query('SELECT 1');
        database = 'up';
      } catch (error) {
        logger.error('health check: database unreachable', error);
      }
      res.status(database === 'up' ? 200 : 503).json({
        status: database === 'up' ? 'ok' : 'degraded',
        database,
        uptimeSeconds: Math.round(process.uptime()),
        tookMs: Date.now() - startedAt,
      });
    }),
  );

  app.use(express.urlencoded({ extended: false, limit: '100kb' }));

  app.use(sessionMiddleware);
  app.use(flashMessages);
  // CSRF needs the parsed body, so it sits after urlencoded() and the session.
  app.use(csrfProtection);
  app.use(asyncHandler(attachLocals));

  app.use('/', shopRouter);
  app.use('/admin', adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
