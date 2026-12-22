/**
 * Which address a login attempt is counted against.
 *
 * This is the whole value of the login ceiling, and it went wrong on the live
 * deployment while working on the machine: behind Cloudflare the forwarded chain put
 * the same visitor in a fresh bucket per request, so seven wrong passwords were seven
 * first attempts. The address now comes from Cloudflare's own header when it is
 * there, and from the chain or the socket when it is not.
 */
import { describe, expect, it } from 'vitest';
import type { Request } from 'express';
import { clientIp } from '../src/middleware/rate-limit.js';

function fakeRequest(
  headers: Record<string, string | undefined>,
  options: { remote?: string; trustProxy?: number; ip?: string } = {},
): Request {
  const lower = new Map(Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]));
  return {
    get: (name: string) => lower.get(name.toLowerCase()) ?? undefined,
    socket: { remoteAddress: options.remote ?? '10.1.2.3' },
    ip: options.ip ?? options.remote ?? '10.1.2.3',
    app: { get: () => options.trustProxy ?? 2 },
  } as unknown as Request;
}

describe('the address a request is counted against', () => {
  it('is the same for one visitor served by two different edge addresses', () => {
    // The live failure: same visitor, same edge header, two edges in the chain.
    const first = fakeRequest(
      { 'cf-connecting-ip': '203.0.113.9', 'x-forwarded-for': '203.0.113.9, 172.70.1.1, 10.0.0.5' },
      { remote: '10.0.0.5' },
    );
    const second = fakeRequest(
      { 'cf-connecting-ip': '203.0.113.9', 'x-forwarded-for': '203.0.113.9, 172.70.9.9, 10.0.0.7' },
      { remote: '10.0.0.7' },
    );

    expect(clientIp(first)).toBe('203.0.113.9');
    expect(clientIp(second)).toBe(clientIp(first));
  });

  it('prefers the edge header over anything in the forwarded chain', () => {
    const req = fakeRequest({ 'cf-connecting-ip': '203.0.113.9', 'x-forwarded-for': '198.51.100.4, 172.70.1.1' });
    expect(clientIp(req)).toBe('203.0.113.9');
  });

  it('uses the last hop the deployment does not trust when there is no edge header', () => {
    const req = fakeRequest({ 'x-forwarded-for': '203.0.113.9, 198.51.100.7' }, { trustProxy: 2 });
    expect(clientIp(req)).toBe('203.0.113.9');
  });

  it('uses the socket when there is no header at all', () => {
    const req = fakeRequest({}, { remote: '192.0.2.44' });
    expect(clientIp(req)).toBe('192.0.2.44');
  });

  it('still answers with something when the socket is unknown', () => {
    const req = { get: () => undefined, socket: {}, ip: undefined, app: { get: () => 2 } } as unknown as Request;
    expect(clientIp(req)).toBe('unknown');
  });
});
