import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import { pool } from '../db/pool.js';
import { env, isProduction } from '../config/env.js';

const PgStore = connectPgSimple(session);

/**
 * Sessions live in Postgres, not in process memory: a restart or a second
 * instance must not empty every cart and log every admin out.
 */
export const sessionMiddleware = session({
  store: new PgStore({
    pool,
    tableName: 'session',
    createTableIfMissing: false,
  }),
  name: 'storex.sid',
  secret: env.SESSION_SECRET,
  resave: false,
  saveUninitialized: true, // an anonymous visitor needs a session id to own a cart
  rolling: true,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
    maxAge: 1000 * 60 * 60 * 24 * 14, // two weeks: a cart should survive a weekend
  },
});
