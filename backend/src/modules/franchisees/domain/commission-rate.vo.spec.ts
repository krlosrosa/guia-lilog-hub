import { CommissionRate } from '~/modules/franchisees/domain/commission-rate.vo';

describe('CommissionRate', () => {
  it('accepts valid commission rates with up to 2 decimal places', () => {
    const rate = CommissionRate.create(12.34);
    expect(rate.toNumber()).toBe(12.34);
    expect(rate.toString()).toBe('12.34');
  });

  it('accepts boundary values 0 and 100', () => {
    expect(CommissionRate.create(0).toNumber()).toBe(0);
    expect(CommissionRate.create(100).toNumber()).toBe(100);
  });

  it.each([-0.01, 100.01, 10.555, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid commission rate %p',
    (raw) => {
      expect(() => CommissionRate.create(raw)).toThrow();
    },
  );

  it('compares commission rates by numeric value', () => {
    const a = CommissionRate.create(15);
    const b = CommissionRate.create(15.0);
    expect(a.equals(b)).toBe(true);
  });
});
