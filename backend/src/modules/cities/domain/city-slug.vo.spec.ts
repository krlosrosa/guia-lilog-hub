import { CitySlug } from '~/modules/cities/domain/city-slug.vo';

describe('CitySlug', () => {
  it('normalizes to lowercase kebab-case', () => {
    const slug = CitySlug.create('  Sao-Paulo-SP  ');
    expect(slug.toString()).toBe('sao-paulo-sp');
  });

  it.each(['', 'a', 'São Paulo', 'sp_capital', '-invalid', 'invalid-'])(
    'rejects invalid slug %j',
    (raw) => {
      expect(() => CitySlug.create(raw)).toThrow();
    },
  );

  it('compares slugs case-insensitively via normalization', () => {
    const a = CitySlug.create('curitiba-pr');
    const b = CitySlug.create('Curitiba-PR');
    expect(a.equals(b)).toBe(true);
  });
});
