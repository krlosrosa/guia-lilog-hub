import { z } from 'zod';

function normalizeDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

const BrazilianPhoneSchema = z
  .string()
  .transform(normalizeDigits)
  .refine((digits) => digits.length >= 10 && digits.length <= 11, {
    message: 'Brazilian phone must have 10 or 11 digits after normalization',
  });

export class BrazilianPhone {
  private constructor(private readonly value: string) {}

  static create(raw: string): BrazilianPhone {
    const parsed = BrazilianPhoneSchema.parse(raw);
    return new BrazilianPhone(parsed);
  }

  toString(): string {
    return this.value;
  }

  toJSON(): string {
    return this.value;
  }

  equals(other: BrazilianPhone): boolean {
    return this.value === other.value;
  }
}
