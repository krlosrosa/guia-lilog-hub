import { EstablishmentSlug } from '~/modules/establishments/domain/establishment-slug.vo';
import { SlugGenerator } from '~/modules/establishments/domain/slug-generator.service';

describe('EstablishmentSlug', () => {
  it('normalizes to lowercase kebab-case', () => {
    const slug = EstablishmentSlug.create('  Padaria-Central  ');
    expect(slug.toString()).toBe('padaria-central');
  });

  it.each(['', 'a', 'São Paulo', 'sp_capital', '-invalid', 'invalid-'])(
    'rejects invalid slug %j',
    (raw) => {
      expect(() => EstablishmentSlug.create(raw)).toThrow();
    },
  );

  it('compares slugs case-insensitively via normalization', () => {
    const a = EstablishmentSlug.create('padaria-central');
    const b = EstablishmentSlug.create('Padaria-Central');
    expect(a.equals(b)).toBe(true);
  });
});

describe('SlugGenerator.slugify', () => {
  it.each([
    ['Padaria Central', 'padaria-central'],
    ['Café & Cia', 'cafe-cia'],
    ['  Loja   Premium  ', 'loja-premium'],
  ])('slugifies %j to %j', (name, expected) => {
    expect(SlugGenerator.slugify(name)).toBe(expected);
  });

  it('rejects names that cannot produce a valid slug', () => {
    expect(() => SlugGenerator.slugify('!!!')).toThrow();
  });
});

describe('SlugGenerator.generateUniqueSlug', () => {
  it('returns base slug when no collision exists', () => {
    const slug = SlugGenerator.generateUniqueSlug('Padaria Central', []);
    expect(slug).toBe('padaria-central');
  });

  it.each([
    [['padaria-central'], 'padaria-central-2'],
    [['padaria-central', 'padaria-central-2'], 'padaria-central-3'],
    [['Padaria-Central'], 'padaria-central-2'],
  ])(
    'adds numeric suffix when existing slugs are %j → %j',
    (existingSlugs, expected) => {
      const slug = SlugGenerator.generateUniqueSlug(
        'Padaria Central',
        existingSlugs,
      );
      expect(slug).toBe(expected);
    },
  );
});
