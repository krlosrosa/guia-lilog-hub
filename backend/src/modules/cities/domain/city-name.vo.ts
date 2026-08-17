import { z } from 'zod';

const CityNameSchema = z
  .string()
  .trim()
  .min(1, { message: 'City name is required' })
  .max(255, { message: 'City name must be at most 255 characters' });

export class CityName {
  private constructor(private readonly value: string) {}

  static create(raw: string): CityName {
    const parsed = CityNameSchema.parse(raw);
    return new CityName(parsed);
  }

  toString(): string {
    return this.value;
  }

  toJSON(): string {
    return this.value;
  }

  equals(other: CityName): boolean {
    return this.value.toLowerCase() === other.value.toLowerCase();
  }

  /** Normalized form used for uniqueness checks (trimmed, case-insensitive key). */
  normalizedForUniqueness(): string {
    return this.value.toLowerCase();
  }
}
