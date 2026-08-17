import { Money } from '~/modules/billing/domain/money.vo';

describe('Money', () => {
  it('creates from decimal BRL with half-up rounding', () => {
    expect(Money.fromDecimalBrl(10.005).toCents()).toBe(1001);
    expect(Money.fromDecimalBrl(49.9).toCents()).toBe(4990);
    expect(Money.fromDecimalBrl(99.9).toDecimalBrl()).toBe(99.9);
  });

  it('creates from cents', () => {
    expect(Money.fromCents(1990).toDecimalBrl()).toBe(19.9);
  });

  it('rejects negative amounts', () => {
    expect(() => Money.fromDecimalBrl(-1)).toThrow();
    expect(() => Money.fromCents(-1)).toThrow();
  });

  it('rejects more than two decimal places via strict parser', () => {
    expect(() => Money.fromDecimalBrlStrict(1.999)).toThrow();
  });

  it('compares equality', () => {
    const left = Money.fromDecimalBrl(49.99);
    const right = Money.fromCents(4999);
    expect(left.equals(right)).toBe(true);
  });
});
