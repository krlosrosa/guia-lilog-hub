import { isPublicUnicastIp } from '~/modules/cinema-agenda/domain/ip-range.util';

describe('isPublicUnicastIp', () => {
  it.each([
    '8.8.8.8',
    '1.1.1.1',
    '104.21.29.68',
    '172.67.148.143',
    '2001:4860:4860::8888',
  ])('accepts public unicast address %s', (address) => {
    expect(isPublicUnicastIp(address)).toBe(true);
  });

  it.each([
    '127.0.0.1',
    '10.0.0.1',
    '172.16.0.1',
    '192.168.1.1',
    '169.254.169.254',
    '::1',
    '::ffff:127.0.0.1',
    'fc00::1',
    'fe80::1',
    '224.0.0.1',
  ])('rejects non-public or non-unicast address %s', (address) => {
    expect(isPublicUnicastIp(address)).toBe(false);
  });

  it('rejects invalid IP strings', () => {
    expect(isPublicUnicastIp('not-an-ip')).toBe(false);
    expect(isPublicUnicastIp('')).toBe(false);
  });
});
