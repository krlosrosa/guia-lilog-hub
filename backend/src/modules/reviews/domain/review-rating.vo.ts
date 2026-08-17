import { z } from 'zod';

const ReviewRatingSchema = z
  .number()
  .int({ message: 'Rating must be an integer' })
  .min(1, { message: 'Rating must be at least 1' })
  .max(5, { message: 'Rating must be at most 5' });

export class ReviewRating {
  private constructor(private readonly value: number) {}

  static create(raw: number): ReviewRating {
    const parsed = ReviewRatingSchema.parse(raw);
    return new ReviewRating(parsed);
  }

  toNumber(): number {
    return this.value;
  }

  equals(other: ReviewRating): boolean {
    return this.value === other.value;
  }
}
