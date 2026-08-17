import { z } from 'zod';

const CitySlugSchema = z
  .string()
  .trim()
  .transform((value) => value.toLowerCase())
  .pipe(
    z
      .string()
      .min(2, { message: 'City slug must be at least 2 characters' })
      .max(64, { message: 'City slug must be at most 64 characters' })
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
        message:
          'City slug must use lowercase letters, numbers and hyphens only',
      }),
  );

export class CitySlug {
  private constructor(private readonly value: string) {}

  static create(raw: string): CitySlug {
    const parsed = CitySlugSchema.parse(raw);
    return new CitySlug(parsed);
  }

  toString(): string {
    return this.value;
  }

  toJSON(): string {
    return this.value;
  }

  equals(other: CitySlug): boolean {
    return this.value === other.value;
  }

  normalizedForUniqueness(): string {
    return this.value;
  }
}
