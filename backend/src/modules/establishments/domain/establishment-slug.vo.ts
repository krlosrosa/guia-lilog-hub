import { z } from 'zod';

const EstablishmentSlugSchema = z
  .string()
  .trim()
  .transform((value) => value.toLowerCase())
  .pipe(
    z
      .string()
      .min(2, { message: 'Establishment slug must be at least 2 characters' })
      .max(120, {
        message: 'Establishment slug must be at most 120 characters',
      })
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
        message:
          'Establishment slug must use lowercase letters, numbers and hyphens only',
      }),
  );

export class EstablishmentSlug {
  private constructor(private readonly value: string) {}

  static create(raw: string): EstablishmentSlug {
    const parsed = EstablishmentSlugSchema.parse(raw);
    return new EstablishmentSlug(parsed);
  }

  toString(): string {
    return this.value;
  }

  toJSON(): string {
    return this.value;
  }

  equals(other: EstablishmentSlug): boolean {
    return this.value === other.value;
  }

  normalizedForUniqueness(): string {
    return this.value;
  }
}
