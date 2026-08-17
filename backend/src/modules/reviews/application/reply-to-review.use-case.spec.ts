import { Test } from '@nestjs/testing';

import { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';
import { RemoveReviewReplyUseCase } from '~/modules/reviews/application/remove-review-reply.use-case';
import { ReplyToReviewUseCase } from '~/modules/reviews/application/reply-to-review.use-case';
import { UpdateReviewReplyUseCase } from '~/modules/reviews/application/update-review-reply.use-case';
import { EstablishmentReview } from '~/modules/reviews/domain/establishment-review.entity';
import {
  REVIEW_ALREADY_ANSWERED_REASON,
  REVIEW_NOT_FOUND_REASON,
} from '~/modules/reviews/domain/review-reason-codes';
import { ReviewRepository } from '~/modules/reviews/domain/review-repository.port';

describe('Review reply use cases', () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const cityId = '22222222-2222-4222-8222-222222222222';
  const establishmentId = '66666666-6666-4666-8666-666666666666';
  const reviewId = '77777777-7777-4777-8777-777777777777';

  let resolveForOwner: ReturnType<typeof vi.fn>;
  let findByIdForEstablishment: ReturnType<typeof vi.fn>;
  let saveReply: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    resolveForOwner = vi.fn().mockResolvedValue({ success: true });
    findByIdForEstablishment = vi.fn();
    saveReply = vi.fn();
  });

  async function createReplyUseCase(): Promise<ReplyToReviewUseCase> {
    const moduleRef = await Test.createTestingModule({
      providers: [
        ReplyToReviewUseCase,
        { provide: EstablishmentsFacade, useValue: { resolveForOwner } },
        {
          provide: ReviewRepository,
          useValue: { findByIdForEstablishment, saveReply },
        },
      ],
    }).compile();
    return moduleRef.get(ReplyToReviewUseCase);
  }

  it('ReplyToReviewUseCase publishes a reply', async () => {
    const review = new EstablishmentReview({
      id: reviewId,
      establishmentId,
      rating: 4,
      authorDisplayName: 'Maria',
    });
    findByIdForEstablishment.mockResolvedValue(review);

    const useCase = await createReplyUseCase();
    const result = await useCase.execute({
      establishmentId,
      ownerId,
      cityId,
      reviewId,
      replyText: 'Obrigado!',
    });

    expect(result.success).toBe(true);
    expect(saveReply).toHaveBeenCalledWith(review);
  });

  it('ReplyToReviewUseCase rejects already answered reviews', async () => {
    const review = new EstablishmentReview({
      id: reviewId,
      establishmentId,
      rating: 4,
      authorDisplayName: 'Maria',
      replyText: 'Existing',
      repliedAt: new Date(),
    });
    findByIdForEstablishment.mockResolvedValue(review);

    const useCase = await createReplyUseCase();
    const result = await useCase.execute({
      establishmentId,
      ownerId,
      cityId,
      reviewId,
      replyText: 'Another',
    });

    expect(result).toEqual({
      success: false,
      reason: REVIEW_ALREADY_ANSWERED_REASON,
    });
    expect(saveReply).not.toHaveBeenCalled();
  });

  it('returns REVIEW_NOT_FOUND for missing scoped reviews', async () => {
    findByIdForEstablishment.mockResolvedValue(null);
    const useCase = await createReplyUseCase();

    const result = await useCase.execute({
      establishmentId,
      ownerId,
      cityId,
      reviewId,
      replyText: 'Obrigado!',
    });

    expect(result).toEqual({
      success: false,
      reason: REVIEW_NOT_FOUND_REASON,
    });
  });

  it('UpdateReviewReplyUseCase edits an existing reply', async () => {
    const review = new EstablishmentReview({
      id: reviewId,
      establishmentId,
      rating: 4,
      authorDisplayName: 'Maria',
      replyText: 'Old',
      repliedAt: new Date(),
    });
    findByIdForEstablishment.mockResolvedValue(review);

    const moduleRef = await Test.createTestingModule({
      providers: [
        UpdateReviewReplyUseCase,
        { provide: EstablishmentsFacade, useValue: { resolveForOwner } },
        {
          provide: ReviewRepository,
          useValue: { findByIdForEstablishment, saveReply },
        },
      ],
    }).compile();

    const result = await moduleRef.get(UpdateReviewReplyUseCase).execute({
      establishmentId,
      ownerId,
      cityId,
      reviewId,
      replyText: 'Updated',
    });

    expect(result.success).toBe(true);
    expect(review.replyText).toBe('Updated');
  });

  it('RemoveReviewReplyUseCase clears the reply', async () => {
    const review = new EstablishmentReview({
      id: reviewId,
      establishmentId,
      rating: 4,
      authorDisplayName: 'Maria',
      replyText: 'Reply',
      repliedAt: new Date(),
    });
    findByIdForEstablishment.mockResolvedValue(review);

    const moduleRef = await Test.createTestingModule({
      providers: [
        RemoveReviewReplyUseCase,
        { provide: EstablishmentsFacade, useValue: { resolveForOwner } },
        {
          provide: ReviewRepository,
          useValue: { findByIdForEstablishment, saveReply },
        },
      ],
    }).compile();

    const result = await moduleRef.get(RemoveReviewReplyUseCase).execute({
      establishmentId,
      ownerId,
      cityId,
      reviewId,
    });

    expect(result.success).toBe(true);
    expect(review.hasReply).toBe(false);
  });
});
