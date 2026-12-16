import { createClient, type RedisClientType } from 'redis';
import { logger } from './logger.js';

/**
 * One cache in front of the read-heavy queries, plus the counters the rate
 * limiter uses.
 *
 * Two implementations behind the same small interface:
 *
 * - Redis, when REDIS_URL is set. Catalogue reads and rate-limit counters then
 *   survive a restart and are shared by every instance.
 * - Memory, otherwise, and also as the automatic fallback when Redis is
 *   configured but unreachable. A cache is an optimisation: if it is down the
 *   shop still works, it just works the slow way. Nothing here is allowed to
 *   throw into a request.
 */
export interface CacheStore {
  readonly kind: 'redis' | 'memory';
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  del(...keys: string[]): Promise<void>;
  incr(key: string, ttlSeconds: number): Promise<number>;
  bumpVersion(name: string): Promise<number>;
  version(name: string): Promise<number>;
}

interface Entry {
  value: unknown;
  expiresAt: number;
}

export class MemoryCache implements CacheStore {
  readonly kind = 'memory' as const;
  private readonly store = new Map<string, Entry>();
  private readonly versions = new Map<string, number>();

  private live(key: string): Entry | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    return entry;
  }

  async get<T>(key: string): Promise<T | null> {
    return (this.live(key)?.value as T) ?? null;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    this.store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
    // Keep the map from growing without bound on a long-running process.
    if (this.store.size > 5000) {
      const now = Date.now();
      for (const [key, entry] of this.store) {
        if (entry.expiresAt <= now) this.store.delete(key);
      }
    }
  }

  async del(...keys: string[]): Promise<void> {
    keys.forEach((key) => this.store.delete(key));
  }

  async incr(key: string, ttlSeconds: number): Promise<number> {
    const entry = this.live(key);
    if (!entry) {
      this.store.set(key, { value: 1, expiresAt: Date.now() + ttlSeconds * 1000 });
      return 1;
    }
    const next = Number(entry.value) + 1;
    entry.value = next;
    return next;
  }

  async bumpVersion(name: string): Promise<number> {
    const next = (this.versions.get(name) ?? 0) + 1;
    this.versions.set(name, next);
    return next;
  }

  async version(name: string): Promise<number> {
    return this.versions.get(name) ?? 0;
  }
}

export class RedisCache implements CacheStore {
  readonly kind = 'redis' as const;
  private readonly fallback = new MemoryCache();
  private degraded = false;
  private client: RedisClientType | null = null;

  constructor(private readonly url: string) {
    this.connect();
  }

  private connect(): void {
    const client = createClient({
      url: this.url,
      // A cache that is down must fail fast rather than queue work behind it.
      socket: { connectTimeout: 1500, reconnectStrategy: (retries) => Math.min(retries * 200, 3000) },
    }) as RedisClientType;

    client.on('error', (error: Error) => {
      if (!this.degraded) {
        logger.warn('redis unavailable, falling back to the in-process cache', error);
        this.degraded = true;
      }
    });
    client.on('ready', () => {
      if (this.degraded) logger.info('redis is back, using it again');
      this.degraded = false;
    });

    client.connect().catch(() => {
      this.degraded = true;
    });
    this.client = client;
  }

  private usable(): boolean {
    return Boolean(this.client?.isReady) && !this.degraded;
  }

  async get<T>(key: string): Promise<T | null> {
    if (!this.usable()) return this.fallback.get<T>(key);
    try {
      const raw = await this.client!.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      this.degraded = true;
      return this.fallback.get<T>(key);
    }
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    if (!this.usable()) return this.fallback.set(key, value, ttlSeconds);
    try {
      await this.client!.set(key, JSON.stringify(value), { EX: ttlSeconds });
    } catch {
      this.degraded = true;
      await this.fallback.set(key, value, ttlSeconds);
    }
  }

  async del(...keys: string[]): Promise<void> {
    if (!this.usable()) return this.fallback.del(...keys);
    try {
      if (keys.length) await this.client!.del(keys);
    } catch {
      this.degraded = true;
      await this.fallback.del(...keys);
    }
  }

  async incr(key: string, ttlSeconds: number): Promise<number> {
    if (!this.usable()) return this.fallback.incr(key, ttlSeconds);
    try {
      const count = await this.client!.incr(key);
      if (count === 1) await this.client!.expire(key, ttlSeconds);
      return count;
    } catch {
      this.degraded = true;
      return this.fallback.incr(key, ttlSeconds);
    }
  }

  async bumpVersion(name: string): Promise<number> {
    if (!this.usable()) return this.fallback.bumpVersion(name);
    try {
      return await this.client!.incr(`v:${name}`);
    } catch {
      this.degraded = true;
      return this.fallback.bumpVersion(name);
    }
  }

  async version(name: string): Promise<number> {
    if (!this.usable()) return this.fallback.version(name);
    try {
      const raw = await this.client!.get(`v:${name}`);
      return raw ? Number(raw) : 0;
    } catch {
      this.degraded = true;
      return this.fallback.version(name);
    }
  }

  /** The client, for the session store. Null while Redis is unreachable. */
  getClient(): RedisClientType | null {
    return this.usable() ? this.client : null;
  }
}

export const cache: CacheStore = process.env.REDIS_URL ? new RedisCache(process.env.REDIS_URL) : new MemoryCache();

export function redisClient(): RedisClientType | null {
  return cache instanceof RedisCache ? cache.getClient() : null;
}

/**
 * Catalogue keys carry a version, so "invalidate everything after an admin
 * edit" is one increment rather than a scan for keys to delete.
 */
export async function catalogKey(parts: string): Promise<string> {
  const version = await cache.version('catalog');
  return `catalog:v${version}:${parts}`;
}

export async function invalidateCatalog(): Promise<void> {
  await cache.bumpVersion('catalog');
}
