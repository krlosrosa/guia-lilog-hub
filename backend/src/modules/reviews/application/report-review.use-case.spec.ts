import { Test } from '@nestjs/testing';

import { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';
import { ReportReviewUseCase } from '~/modules/reviews/application/report-review.use-case';
import { EstablishmentReview } from '~/modules/reviews/domain/establishment-review.entity';
import {
  REVIEW_NOT_FOUND_REASON,
  REVIEW_REPORT_ALREADY_PENDING_REASON,
} from '~/modules/reviews/domain/review-reason-codes';
import { ReviewReportRepository } from '~/modules/reviews/domain/review-report-repository.port';
import { ReviewRepository } from '~/modules/reviews/domain/review-repository.port';

describe('ReportReviewUseCase', () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const cityId = '22222222-2222-4222-8222-222222222222';
  const establishmentId = '66666666-6666-4666-8666-666666666666';
  const reviewId = '77777777-7777-4777-8777-777777777777';

  let useCase: ReportReviewUseCase;
  let resolveForOwner: ReturnType<typeof vi.fn>;
  let findByIdForEstablishment: ReturnType<typeof vi.fn>;
  let findPendingByReviewId: ReturnType<typeof vi.fn>;
  let create: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    resolveForOwner = vi.fn().mockResolvedValue({ success: true });
    findByIdForEstablishment = vi.fn().mockResolvedValue(
      new EstablishmentReview({
        id: reviewId,
        establishmentId,
        rating: 1,
        authorDisplayName: 'Anon',
      }),
    );
    findPendingByReviewId = vi.fn().mockResolvedValue(null);
    create = vi.fn().mockResolvedValue({
      id: 'report-1',
      reviewId,
      reportedByOwnerId: ownerId,
      reason: 'FAKE_OR_SPAM',
      description: null,
      status: 'PENDING',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const moduleRef = await Test.createTestingModule({
      providers: [
        ReportReviewUseCase,
        { provide: EstablishmentsFacade, useValue: { resolveForOwner } },
        {
          provide: ReviewRepository,
          useValue: { findByIdForEstablishment },
        },
        {
          provide: ReviewReportRepository,
          useValue: { findPendingByReviewId, create },
        },
      ],
    }).compile();

    useCase = moduleRef.get(ReportReviewUseCase);
  });

  it('creates a pending report', async () => {
    const result = await useCase.execute({
      establishmentId,
      ownerId,
      cityId,
      reviewId,
      reason: 'FAKE_OR_SPAM',
    });

    expect(result.success).toBe(true);
    expect(create).toHaveBeenCalledWith({
      reviewId,
      reportedByOwnerId: ownerId,
      reason: 'FAKE_OR_SPAM',
      description: null,
    });
  });

  it('rejects when a pending report already exists', async () => {
    findPendingByReviewId.mockResolvedValue({ id: 'existing' });

    const result = await useCase.execute({
      establishmentId,
      ownerId,
      cityId,
      reviewId,
      reason: 'OTHER',
    });

    expect(result).toEqual({
      success: false,
      reason: REVIEW_REPORT_ALREADY_PENDING_REASON,
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('returns REVIEW_NOT_FOUND when review is out of scope', async () => {
    findByIdForEstablishment.mockResolvedValue(null);

    const result = await useCase.execute({
      establishmentId,
      ownerId,
      cityId,
      reviewId,
      reason: 'OTHER',
    });

    expect(result).toEqual({
      success: false,
      reason: REVIEW_NOT_FOUND_REASON,
    });
  });
});
