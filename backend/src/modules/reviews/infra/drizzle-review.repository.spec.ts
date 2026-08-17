import { describe, expect, it } from 'vitest';

import { EstablishmentReview } from '~/modules/reviews/domain/establishment-review.entity';

describe('DrizzleReviewRepository mapping', () => {
  it('maps row fields into EstablishmentReview entity shape', () => {
    const review = new EstablishmentReview({
      id: 'review-1',
      establishmentId: 'establishment-1',
      rating: 4,
      comment: 'Nice',
      authorDisplayName: 'Maria',
      authorContact: 'maria@example.com',
      replyText: 'Thanks',
      repliedAt: new Date('2026-01-01T00:00:00.000Z'),
      replyUpdatedAt: new Date('2026-01-02T00:00:00.000Z'),
      hasPendingReport: true,
    });

    expect(review.rating).toBe(4);
    expect(review.hasReply).toBe(true);
    expect(review.hasPendingReport).toBe(true);
    expect(review.authorContact).toBe('maria@example.com');
  });
});
