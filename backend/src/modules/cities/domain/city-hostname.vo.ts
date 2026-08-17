import { z } from 'zod';

const CityHostnameSchema = z
  .string()
  .trim()
  .transform((value) => value.toLowerCase())
  .pipe(
    z
      .string()
      .min(3, { message: 'City hostname is too short' })
      .max(255, { message: 'City hostname must be at most 255 characters' })
      .regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/, {
        message: 'City hostname must be a valid domain name',
      }),
  );

export class CityHostname {
  private constructor(private readonly value: string) {}

  static create(raw: string | null | undefined): CityHostname | null {
    if (raw === null || raw === undefined) {
      return null;
    }

    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return null;
    }

    const parsed = CityHostnameSchema.parse(trimmed);
    return new CityHostname(parsed);
  }

  toString(): string {
    return this.value;
  }

  toJSON(): string {
    return this.value;
  }

  equals(other: CityHostname): boolean {
    return this.value === other.value;
  }

  normalizedForUniqueness(): string {
    return this.value;
  }
}
