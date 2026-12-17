import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import RedisStore from 'connect-redis';
import { pool } from '../db/pool.js';
import { env, isProduction } from '../config/env.js';
import { redisClient } from '../lib/cache.js';
import { logger } from '../lib/logger.js';

const PgStore = connectPgSimple(session);

/**
 * Sessions live in a shared store, never in process memory: a restart or a
 * second instance must not empty every cart and log every admin out.
 *
 * Redis when it is configured and reachable, Postgres otherwise. Both are
 * durable enough for a cart; Redis is simply the one that does not put a write
 * on the database for every request. If Redis is configured but down at boot,
 * the shop starts on Postgres rather than failing to start.
 */
function buildStore(): session.Store {
  const client = redisClient();
  if (client) {
    logger.info('sessions: redis');
    return new RedisStore({ client, prefix: 'storex:sess:' });
  }
  if (process.env.REDIS_URL) {
    logger.warn('sessions: REDIS_URL is set but redis is unreachable, using postgres');
  }
  return new PgStore({
    pool,
    tableName: 'session',
    createTableIfMissing: false,
  });
}

export const sessionMiddleware = session({
  store: buildStore(),
  name: 'storex.sid',
  secret: env.SESSION_SECRET,
  resave: false,
  // A session is written when something is actually put in it - a cart line, a
  // flash, a CSRF token on a form page - not for every anonymous request. A bot
  // hitting the home page used to create a row and a cookie each time.
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
    maxAge: 1000 * 60 * 60 * 24 * 14, // two weeks: a cart should survive a weekend
  },
});
