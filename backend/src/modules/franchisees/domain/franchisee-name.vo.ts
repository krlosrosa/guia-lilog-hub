import { z } from 'zod';

const FranchiseeNameSchema = z
  .string()
  .trim()
  .min(2, { message: 'Franchisee name must be at least 2 characters' })
  .max(255, { message: 'Franchisee name must be at most 255 characters' });

export class FranchiseeName {
  private constructor(private readonly value: string) {}

  static create(raw: string): FranchiseeName {
    const parsed = FranchiseeNameSchema.parse(raw);
    return new FranchiseeName(parsed);
  }

  toString(): string {
    return this.value;
  }

  toJSON(): string {
    return this.value;
  }

  equals(other: FranchiseeName): boolean {
    return this.value.toLowerCase() === other.value.toLowerCase();
  }

  /** Normalized form used for search and uniqueness checks. */
  normalizedForSearch(): string {
    return this.value.toLowerCase();
  }
}
