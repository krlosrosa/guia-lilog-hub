import { z } from 'zod';

const emailSchema = z
  .string()
  .trim()
  .email()
  .max(255)
  .transform((value) => value.toLowerCase());

export class Email {
  private constructor(private readonly value: string) {}

  static create(raw: string): Email {
    const parsed = emailSchema.parse(raw);
    return new Email(parsed);
  }

  toString(): string {
    return this.value;
  }

  equals(other: Email): boolean {
    return this.value === other.value;
  }
}
