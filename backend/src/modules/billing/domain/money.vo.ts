import { z } from 'zod';

const MIN_CENTS = 0;
const MAX_CENTS = 99_999_999;

const MoneyCentsSchema = z
  .number()
  .int({ message: 'Money amount must be an integer number of cents' })
  .min(MIN_CENTS, { message: 'Money amount must be at least zero' })
  .max(MAX_CENTS, { message: 'Money amount exceeds maximum allowed value' });

function hasAtMostTwoDecimalPlaces(value: number): boolean {
  const cents = Math.round(value * 100);
  return Number.isFinite(value) && Math.abs(value - cents / 100) < 1e-9;
}

const MoneyDecimalInputSchema = z
  .number()
  .min(0, { message: 'Money amount must be at least zero' })
  .max(999_999.99, { message: 'Money amount exceeds maximum allowed value' });

const MoneyDecimalStrictSchema = MoneyDecimalInputSchema.refine(
  hasAtMostTwoDecimalPlaces,
  { message: 'Money amount must have at most 2 decimal places' },
);

export class Money {
  private constructor(private readonly cents: number) {}

  static fromCents(cents: number): Money {
    return new Money(MoneyCentsSchema.parse(cents));
  }

  static fromDecimalBrl(amount: number): Money {
    const parsed = MoneyDecimalInputSchema.parse(amount);
    return new Money(Math.round(parsed * 100));
  }

  /** Validates at most two decimal places before conversion (API/DTO boundary). */
  static fromDecimalBrlStrict(amount: number): Money {
    const parsed = MoneyDecimalStrictSchema.parse(amount);
    return new Money(Math.round(parsed * 100));
  }

  toCents(): number {
    return this.cents;
  }

  toDecimalBrl(): number {
    return this.cents / 100;
  }

  toString(): string {
    return this.toDecimalBrl().toFixed(2);
  }

  toJSON(): number {
    return this.toDecimalBrl();
  }

  equals(other: Money): boolean {
    return this.cents === other.cents;
  }
}
