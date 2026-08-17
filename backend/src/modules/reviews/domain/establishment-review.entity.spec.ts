import { describe, expect, it } from 'vitest';

import { EstablishmentReview } from '~/modules/reviews/domain/establishment-review.entity';
import {
  REVIEW_ALREADY_ANSWERED_REASON,
  REVIEW_REPLY_INVALID_REASON,
  REVIEW_REPLY_NOT_FOUND_REASON,
} from '~/modules/reviews/domain/review-reason-codes';

function unansweredReview(): EstablishmentReview {
  return new EstablishmentReview({
    establishmentId: 'establishment-1',
    rating: 4,
    authorDisplayName: 'Maria Silva',
    comment: 'Great place',
  });
}

describe('EstablishmentReview', () => {
  it('publishes a reply on an unanswered review', () => {
    const review = unansweredReview();
    const result = review.reply('Thank you for your feedback!');

    expect(result).toEqual({ ok: true });
    expect(review.replyText).toBe('Thank you for your feedback!');
    expect(review.repliedAt).not.toBeNull();
    expect(review.replyUpdatedAt).toEqual(review.repliedAt);
  });

  it('rejects a second reply', () => {
    const review = unansweredReview();
    review.reply('First reply');

    expect(review.reply('Second reply')).toEqual({
      ok: false,
      reason: REVIEW_ALREADY_ANSWERED_REASON,
    });
  });

  it('rejects empty or overlong reply text', () => {
    const review = unansweredReview();

    expect(review.reply('   ')).toEqual({
      ok: false,
      reason: REVIEW_REPLY_INVALID_REASON,
    });
    expect(review.reply('x'.repeat(1001))).toEqual({
      ok: false,
      reason: REVIEW_REPLY_INVALID_REASON,
    });
  });

  it('edits an existing reply without changing repliedAt', () => {
    const review = unansweredReview();
    review.reply('Original reply');
    const repliedAt = review.repliedAt;

    const result = review.editReply('Updated reply');

    expect(result).toEqual({ ok: true });
    expect(review.replyText).toBe('Updated reply');
    expect(review.repliedAt).toEqual(repliedAt);
    expect(review.replyUpdatedAt).not.toBeNull();
  });

  it('rejects editing or removing when there is no reply', () => {
    const review = unansweredReview();

    expect(review.editReply('Anything')).toEqual({
      ok: false,
      reason: REVIEW_REPLY_NOT_FOUND_REASON,
    });
    expect(review.removeReply()).toEqual({
      ok: false,
      reason: REVIEW_REPLY_NOT_FOUND_REASON,
    });
  });

  it('removes an existing reply', () => {
    const review = unansweredReview();
    review.reply('Reply to remove');

    expect(review.removeReply()).toEqual({ ok: true });
    expect(review.replyText).toBeNull();
    expect(review.repliedAt).toBeNull();
    expect(review.replyUpdatedAt).toBeNull();
    expect(review.hasReply).toBe(false);
  });
});
