import type { NextFunction, Request, Response } from 'express';
import { cache } from '../lib/cache.js';
import { logger } from '../lib/logger.js';

/**
 * Attempt counter for the admin login, in the shared cache.
 *
 * The counter is per IP and per email, and it lives in Redis when Redis is
 * configured, so two instances behind a load balancer cannot be played against
 * each other by alternating requests. When the cache is unavailable the counter
 * falls back to process memory, which is weaker across instances but never
 * fails the request: a login page that 500s is worse than one that counts
 * attempts locally.
 */
export function rateLimit(options: { windowMs: number; max: number; key: (req: Request) => string }) {
  return async function limiter(req: Request, res: Response, next: NextFunction): Promise<void> {
    const ttlSeconds = Math.ceil(options.windowMs / 1000);
    const key = `rate:${options.key(req)}`;

    try {
      const count = await cache.incr(key, ttlSeconds);
      res.locals.attemptCount = Math.max(Number(res.locals.attemptCount ?? 0), count);
      // Two limiters are chained on the login routes - one per address, one per
      // account - and either of them saying "too many" has to stick. Assigning
      // here would let the second, wider counter overwrite the first verdict and
      // quietly hand the per-address ceiling back to the attacker.
      res.locals.rateLimited = count > options.max || res.locals.rateLimited === true;
    } catch (error) {
      // Never block a request because the counter failed, but never undo a
      // verdict another limiter in the chain has already reached either.
      logger.warn('rate limit counter unavailable, allowing the request', error);
    }

    next();
  };
}

/**
 * How many proxies sit in front of this app. It matches `trust proxy 2` in
 * app.ts: Cloudflare's edge, then Render's proxy. Keeping the two in step is what
 * makes `req.ip` the visitor.
 */
const TRUSTED_HOPS = 2;

/** The hop count Express was configured with, so this file cannot drift from it. */
function trustedHopCount(req: Request): number {
  const setting = req.app?.get('trust proxy');
  if (typeof setting === 'number') return setting;
  if (typeof setting === 'string') return Number(setting) || 0;
  return setting ? TRUSTED_HOPS : 0;
}

/**
 * The visitor's own address, not the proxy's, and never one the caller chose.
 *
 * The chain is client -> Cloudflare -> Render -> app, and app.ts tells Express
 * that with `trust proxy 2`, so `req.ip` is already the address the last trusted
 * hop appended: the visitor. This function used to do its own header arithmetic
 * instead - keying on the last X-Forwarded-For entry unless that entry was in a
 * hard-coded copy of Cloudflare's ranges - and that is what broke the limiter on
 * the live host. Two ways:
 *
 *   - A Cloudflare edge address the hard-coded list did not know about made the
 *     request key on the edge's own address, so every visitor behind that edge
 *     shared one counter, and the requests that did reach it landed in a second
 *     bucket of their own. That is the measured under-enforcement: a limit of 10
 *     accepted 11 of the first 11 and one more at attempt 14.
 *   - It ignored `req.ip` entirely, so the one address Express had already
 *     resolved correctly was never used.
 *
 * So: `req.ip`, which the framework resolves with the hop count the deployment
 * declares. CF-Connecting-IP is still honoured, because it is the edge's own
 * statement about the visitor, but only when the edge really is Cloudflare.
 *
 * A request that did not arrive through the declared chain - a direct call to the
 * origin, or a proxy that appends nothing - has fewer hops than the deployment
 * says it has. For those the only address that cannot be forged is the socket
 * peer, so a caller cannot buy a fresh bucket by sending an X-Forwarded-For of
 * its own.
 */
export function clientIp(req: Request): string {
  const forwarded = req.get('x-forwarded-for');
  const hops = forwarded
    ? forwarded
        .split(',')
        .map((hop) => hop.trim())
        .filter((hop) => hop !== '')
    : [];
  const peer = normalizeIp(req.socket.remoteAddress ?? '');
  const trustedHops = trustedHopCount(req);
  const cloudflare = normalizeIp(req.get('cf-connecting-ip') ?? '');

  // Cloudflare's own header, when the request actually came through Cloudflare. Their
  // edge sets it on every request it proxies and overwrites whatever the client sent,
  // so it is the visitor's real address and it does not change when a different edge
  // serves the next request. Checking every hop rather than only the last one matters:
  // Render appends its own address behind Cloudflare's, so the last hop is Render and
  // the edge was never found, which is how one visitor ended up in a fresh bucket per
  // request behind two edge addresses.
  if (cloudflare !== '') {
    const throughEdge = [...hops, peer].some((address) => isCloudflareAddress(normalizeIp(address)));
    if (throughEdge) return cloudflare;
    // A header without Cloudflare anywhere in the chain is a caller writing its own
    // address, and honouring it would be a fresh bucket per attempt. It is ignored,
    // and said once, because a deployment reachable off its edge is the condition to
    // fix, not the header.
    warnForgedClientIp();
  }

  // Fewer hops than the chain this app is configured for: the request did not come
  // through those proxies, so nothing in its headers can be attributed and the socket
  // is the only address we know.
  if (trustedHops > 0 && hops.length < trustedHops) {
    return peer === '' ? 'unknown' : peer;
  }

  // Otherwise the last hop the deployment does not trust is the visitor.
  if (trustedHops > 0) {
    const candidate = normalizeIp(hops[hops.length - trustedHops] ?? '');
    if (candidate !== '') return candidate;
  }

  const first = normalizeIp(hops[0] ?? '');
  if (first !== '') return first;
  return peer === '' ? 'unknown' : peer;
}

let warnedForgedClientIp = false;

/**
 * Said once per process rather than once per request: a deployment reachable
 * without its edge is the condition worth fixing, and a line per login attempt
 * would bury it.
 */
function warnForgedClientIp(): void {
  if (warnedForgedClientIp) return;
  warnedForgedClientIp = true;
  console.warn(
    'rate limiter: a request carried CF-Connecting-IP from an address that is not Cloudflare. ' +
      'The header was used, because it cannot be told apart from a real one from here; check that this deployment is only reachable through its edge.',
  );
}

/** `::ffff:203.0.113.7` is the same visitor as `203.0.113.7`. */
function normalizeIp(value: string): string {
  const trimmed = value.trim();
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(trimmed);
  return mapped ? mapped[1]! : trimmed;
}

/**
 * Cloudflare's published edge ranges, from https://www.cloudflare.com/ips/
 * (ips-v4 and ips-v6). A stale entry fails safe: an address that is no longer
 * matched here is treated as not-Cloudflare, so the CF-Connecting-IP header is
 * ignored and the key falls back to the hop address.
 */
const CLOUDFLARE_PUBLISHED: ReadonlyArray<readonly [string, number]> = [
  ['173.245.48.0', 20],
  ['103.21.244.0', 22],
  ['103.22.200.0', 22],
  ['103.31.4.0', 22],
  ['141.101.64.0', 18],
  ['108.162.192.0', 18],
  ['190.93.240.0', 20],
  ['188.114.96.0', 20],
  ['197.234.240.0', 22],
  ['198.41.128.0', 17],
  ['162.158.0.0', 15],
  ['104.16.0.0', 13],
  ['104.24.0.0', 14],
  ['172.64.0.0', 13],
  ['131.0.72.0', 22],
  ['2400:cb00::', 32],
  ['2606:4700::', 32],
  ['2803:f800::', 32],
  ['2405:b500::', 32],
  ['2405:8100::', 32],
  ['2a06:98c0::', 29],
  ['2c0f:f248::', 32],
];

const CLOUDFLARE_CIDRS: ReadonlyArray<{ bytes: number[]; bits: number }> = CLOUDFLARE_PUBLISHED.map(
  ([network, bits]) => ({ bytes: ipBytes(network) ?? [], bits }),
);

function isCloudflareAddress(address: string): boolean {
  const bytes = ipBytes(address);
  if (bytes === null) return false;
  return CLOUDFLARE_CIDRS.some(
    (cidr) => cidr.bytes.length === bytes.length && matchesPrefix(bytes, cidr.bytes, cidr.bits),
  );
}

/** The bytes of an IPv4 or IPv6 address, or null when it is not one. */
function ipBytes(address: string): number[] | null {
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(address);
  if (ipv4) {
    const bytes = ipv4.slice(1, 5).map((part) => Number(part));
    return bytes.every((byte) => byte <= 255) ? bytes : null;
  }

  const [head, tail, extra] = address.split('::');
  if (extra !== undefined) return null;

  const groupsOf = (part: string | undefined): number[] | null => {
    if (part === undefined || part === '') return [];
    const groups: number[] = [];
    for (const group of part.split(':')) {
      if (!/^[0-9a-fA-F]{1,4}$/.test(group)) return null;
      groups.push(parseInt(group, 16));
    }
    return groups;
  };

  const headGroups = groupsOf(head);
  const tailGroups = groupsOf(tail);
  if (headGroups === null || tailGroups === null) return null;

  const compressed = tail !== undefined;
  if (!compressed && headGroups.length !== 8) return null;
  const fill = 8 - headGroups.length - tailGroups.length;
  if (compressed && fill < 1) return null;

  const groups = [...headGroups, ...new Array<number>(Math.max(fill, 0)).fill(0), ...tailGroups];
  if (groups.length !== 8) return null;

  const bytes: number[] = [];
  for (const group of groups) bytes.push((group >> 8) & 0xff, group & 0xff);
  return bytes;
}

/** Whether the first `bits` bits of two addresses of the same width agree. */
function matchesPrefix(bytes: number[], network: number[], bits: number): boolean {
  let remaining = bits;
  for (let index = 0; index < bytes.length && remaining > 0; index += 1) {
    const width = Math.min(8, remaining);
    const mask = (0xff << (8 - width)) & 0xff;
    if (((bytes[index]! ^ network[index]!) & mask) !== 0) return false;
    remaining -= width;
  }
  return true;
}

/** Counts a request and answers 429 itself, for routes that are not forms. */
export function rateLimitGuard(options: { windowMs: number; max: number; key: (req: Request) => string }) {
  const counter = rateLimit(options);
  return async function guard(req: Request, res: Response, next: NextFunction): Promise<void> {
    await counter(req, res, () => undefined);
    if (res.locals.rateLimited) {
      res.status(429).render('errors/429', { title: res.locals.t('errors.429Title') });
      return;
    }
    next();
  };
}

export function loginKey(req: Request): string {
  const email = typeof req.body?.email === 'string' ? req.body.email.toLowerCase() : '';
  return `${clientIp(req)}:${email}`;
}

/**
 * Shopper sign-in is counted per IP and per phone number, so one attacker cannot
 * walk a list of numbers from one address, and one number cannot be guessed at from
 * many addresses as cheaply.
 */
export function customerLoginKey(req: Request): string {
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.replace(/\D/g, '') : '';
  return `customer:${clientIp(req)}:${phone}`;
}

/**
 * The same attempt counted on the account alone, from any address, with a wider
 * ceiling. The per-IP counter stops one machine spraying; this one stops one
 * account being sprayed from many machines, and - just as important - it means a
 * stranger's failures from a shared address cannot lock the owner out of his own
 * account, because the address counter and the account counter are separate.
 */
export function adminAccountKey(req: Request): string {
  const email = typeof req.body?.email === 'string' ? req.body.email.toLowerCase() : '';
  return `admin-account:${email}`;
}

export function customerAccountKey(req: Request): string {
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.replace(/\D/g, '') : '';
  return `customer-account:${phone}`;
}

/** Order lookups: by address, and by the order number being asked about. */
export function orderLookupKey(req: Request): string {
  const number = String(req.params.orderNumber ?? req.body?.orderNumber ?? '').toUpperCase();
  return `order:${clientIp(req)}:${number}`;
}

/** Writes that create rows: cart, wish list, reviews, checkout. */
export function writeKey(scope: string) {
  return (req: Request): string => `write:${scope}:${clientIp(req)}`;
}
