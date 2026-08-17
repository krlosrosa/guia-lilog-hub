import { describe, expect, it } from 'vitest';

import { ReviewRating } from '~/modules/reviews/domain/review-rating.vo';

describe('ReviewRating', () => {
  it('accepts integers from 1 to 5', () => {
    for (let value = 1; value <= 5; value += 1) {
      expect(ReviewRating.create(value).toNumber()).toBe(value);
    }
  });

  it('rejects 0, 6 and non-integers', () => {
    expect(() => ReviewRating.create(0)).toThrow();
    expect(() => ReviewRating.create(6)).toThrow();
    expect(() => ReviewRating.create(4.5)).toThrow();
  });
});
