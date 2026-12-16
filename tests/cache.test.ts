/**
 * The cache is an optimisation, so the cases that matter are: it stores and
 * expires, counters increment inside their window, the version key moves, and a
 * Redis that cannot be reached degrades to the in-process cache instead of
 * throwing into a request.
 */
import { describe, expect, it } from 'vitest';
import { MemoryCache, RedisCache } from '../src/lib/cache.js';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('memory cache', () => {
  it('returns what was stored, and nothing after the ttl', async () => {
    const cache = new MemoryCache();
    await cache.set('key', { hello: 'world' }, 1);

    expect(await cache.get<{ hello: string }>('key')).toEqual({ hello: 'world' });

    await sleep(1100);
    expect(await cache.get('key')).toBeNull();
  });

  it('counts attempts within the window', async () => {
    const cache = new MemoryCache();
    expect(await cache.incr('rate:a', 60)).toBe(1);
    expect(await cache.incr('rate:a', 60)).toBe(2);
    expect(await cache.incr('rate:b', 60)).toBe(1);
  });

  it('moves the catalogue version, which is how admin writes invalidate', async () => {
    const cache = new MemoryCache();
    expect(await cache.version('catalog')).toBe(0);
    expect(await cache.bumpVersion('catalog')).toBe(1);
    expect(await cache.version('catalog')).toBe(1);
  });
});

describe('redis cache when redis is not there', () => {
  it('falls back to memory instead of throwing', async () => {
    // Nothing listens on this port, which is the point.
    const cache = new RedisCache('redis://127.0.0.1:6390');

    await expect(cache.set('k', 'v', 30)).resolves.toBeUndefined();
    expect(await cache.get<string>('k')).toBe('v');
    expect(await cache.incr('counter', 30)).toBe(1);
    expect(await cache.bumpVersion('catalog')).toBe(1);
    await expect(cache.del('k')).resolves.toBeUndefined();
    expect(await cache.get('k')).toBeNull();
  });
});
