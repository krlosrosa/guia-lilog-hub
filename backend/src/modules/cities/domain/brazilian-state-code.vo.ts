import { z } from 'zod';

const BRAZILIAN_UFS = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
] as const;

const BrazilianStateCodeSchema = z
  .string()
  .trim()
  .transform((value) => value.toUpperCase())
  .refine(
    (value) => value.length === 2 && BRAZILIAN_UFS.includes(value as (typeof BRAZILIAN_UFS)[number]),
    { message: 'Invalid Brazilian state code (UF)' },
  );

export class BrazilianStateCode {
  private constructor(private readonly value: string) {}

  static create(raw: string): BrazilianStateCode {
    const parsed = BrazilianStateCodeSchema.parse(raw);
    return new BrazilianStateCode(parsed);
  }

  toString(): string {
    return this.value;
  }

  toJSON(): string {
    return this.value;
  }

  equals(other: BrazilianStateCode): boolean {
    return this.value === other.value;
  }

  /** Normalized form used for uniqueness checks (uppercase UF). */
  normalized(): string {
    return this.value;
  }
}
