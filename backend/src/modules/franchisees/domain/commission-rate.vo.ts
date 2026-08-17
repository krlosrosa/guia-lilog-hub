import { z } from 'zod';

function hasAtMostTwoDecimalPlaces(value: number): boolean {
  return Number.isFinite(value) && Math.round(value * 100) === value * 100;
}

const CommissionRateSchema = z
  .number()
  .min(0, { message: 'Commission rate must be at least 0' })
  .max(100, { message: 'Commission rate must be at most 100' })
  .refine(hasAtMostTwoDecimalPlaces, {
    message: 'Commission rate must have at most 2 decimal places',
  });

export class CommissionRate {
  private constructor(private readonly value: number) {}

  static create(raw: number): CommissionRate {
    const parsed = CommissionRateSchema.parse(raw);
    return new CommissionRate(parsed);
  }

  toNumber(): number {
    return this.value;
  }

  toString(): string {
    return this.value.toFixed(2);
  }

  toJSON(): number {
    return this.value;
  }

  equals(other: CommissionRate): boolean {
    return this.value === other.value;
  }
}
