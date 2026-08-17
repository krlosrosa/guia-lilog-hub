import { z } from 'zod';

const AsaasWalletIdSchema = z
  .string()
  .uuid({ message: 'Asaas wallet id must be a valid UUID' });

export class AsaasWalletId {
  private constructor(private readonly value: string) {}

  static create(raw: string): AsaasWalletId {
    const parsed = AsaasWalletIdSchema.parse(raw.trim());
    return new AsaasWalletId(parsed);
  }

  toString(): string {
    return this.value;
  }

  toJSON(): string {
    return this.value;
  }

  equals(other: AsaasWalletId): boolean {
    return this.value === other.value;
  }
}
