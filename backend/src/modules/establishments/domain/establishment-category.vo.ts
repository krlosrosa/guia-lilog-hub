import { z } from 'zod';

export const ESTABLISHMENT_CATEGORIES = [
  'RESTAURANT',
  'BEAUTY',
  'HEALTH',
  'FASHION',
  'SERVICES',
  'OTHER',
] as const;

export type EstablishmentCategoryValue =
  (typeof ESTABLISHMENT_CATEGORIES)[number];

const EstablishmentCategorySchema = z.enum(ESTABLISHMENT_CATEGORIES, {
  message: 'Establishment category must be a valid enum value',
});

export class EstablishmentCategory {
  private constructor(private readonly value: EstablishmentCategoryValue) {}

  static create(raw: string): EstablishmentCategory {
    const parsed = EstablishmentCategorySchema.parse(raw);
    return new EstablishmentCategory(parsed);
  }

  toString(): EstablishmentCategoryValue {
    return this.value;
  }

  toJSON(): EstablishmentCategoryValue {
    return this.value;
  }

  equals(other: EstablishmentCategory): boolean {
    return this.value === other.value;
  }
}
