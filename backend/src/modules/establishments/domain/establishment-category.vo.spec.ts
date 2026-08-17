import { EstablishmentCategory } from '~/modules/establishments/domain/establishment-category.vo';

describe('EstablishmentCategory', () => {
  it.each([
    'RESTAURANT',
    'BEAUTY',
    'HEALTH',
    'FASHION',
    'SERVICES',
    'OTHER',
  ])('accepts valid category %s', (raw) => {
    expect(EstablishmentCategory.create(raw).toString()).toBe(raw);
  });

  it.each(['INVALID', '', 'restaurant', 'FOOD'])(
    'rejects invalid category %j',
    (raw) => {
      expect(() => EstablishmentCategory.create(raw)).toThrow();
    },
  );

  it('compares categories by value', () => {
    const a = EstablishmentCategory.create('BEAUTY');
    const b = EstablishmentCategory.create('BEAUTY');
    expect(a.equals(b)).toBe(true);
  });
});
