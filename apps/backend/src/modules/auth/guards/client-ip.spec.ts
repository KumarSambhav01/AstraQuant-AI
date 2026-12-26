jest.mock('@astraquant/shared-config', () => ({ env: {} }));
jest.mock('../../../infrastructure/cache', () => ({ CacheService: class {} }));

import { clientIp } from './auth-rate-limit.guard';

const SECRET = 's'.repeat(32);
const request = (headers: Record<string, string>) => ({ ip: '10.0.0.1', headers }) as never;

describe('clientIp', () => {
  it('believes the forwarded address only with the shared secret', () => {
    const headers = { 'x-client-ip': '203.0.113.7', 'x-auth-proxy-secret': SECRET };

    expect(clientIp(request(headers), SECRET)).toBe('203.0.113.7');
    expect(clientIp(request({ ...headers, 'x-auth-proxy-secret': 'x'.repeat(32) }), SECRET)).toBe('10.0.0.1');
    expect(clientIp(request(headers), undefined)).toBe('10.0.0.1');
    expect(clientIp(request({ ...headers, 'x-client-ip': 'junk' }), SECRET)).toBe('10.0.0.1');
  });
});
