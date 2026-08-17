import { CityName } from '~/modules/cities/domain/city-name.vo';

describe('CityName', () => {
  it('trims and accepts a valid name', () => {
    const name = CityName.create('  São Paulo  ');
    expect(name.toString()).toBe('São Paulo');
  });

  it.each(['', '   '])('rejects empty name %j', (raw) => {
    expect(() => CityName.create(raw)).toThrow();
  });

  it('compares names case-insensitively', () => {
    const a = CityName.create('Curitiba');
    const b = CityName.create('curitiba');
    expect(a.equals(b)).toBe(true);
  });
});
