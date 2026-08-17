import { CityHostname } from '~/modules/cities/domain/city-hostname.vo';

describe('CityHostname', () => {
  it('accepts a valid FQDN', () => {
    const hostname = CityHostname.create('sp.guia.com.br');
    expect(hostname?.toString()).toBe('sp.guia.com.br');
  });

  it('returns null for empty optional values', () => {
    expect(CityHostname.create(undefined)).toBeNull();
    expect(CityHostname.create(null)).toBeNull();
    expect(CityHostname.create('   ')).toBeNull();
  });

  it.each(['not-a-domain', 'localhost', 'bad..domain.com'])(
    'rejects invalid hostname %j',
    (raw) => {
      expect(() => CityHostname.create(raw)).toThrow();
    },
  );
});
