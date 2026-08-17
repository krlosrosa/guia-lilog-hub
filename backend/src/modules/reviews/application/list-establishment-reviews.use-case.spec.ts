import { Test } from '@nestjs/testing';

import { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import { ListEstablishmentReviewsUseCase } from '~/modules/reviews/application/list-establishment-reviews.use-case';
import { EstablishmentReview } from '~/modules/reviews/domain/establishment-review.entity';
import { ReviewRepository } from '~/modules/reviews/domain/review-repository.port';

describe('ListEstablishmentReviewsUseCase', () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const cityId = '22222222-2222-4222-8222-222222222222';
  const establishmentId = '66666666-6666-4666-8666-666666666666';

  let useCase: ListEstablishmentReviewsUseCase;
  let resolveForOwner: ReturnType<typeof vi.fn>;
  let listByEstablishment: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    resolveForOwner = vi.fn().mockResolvedValue({ success: true });
    listByEstablishment = vi.fn().mockResolvedValue({ items: [], total: 0 });

    const moduleRef = await Test.createTestingModule({
      providers: [
        ListEstablishmentReviewsUseCase,
        {
          provide: EstablishmentsFacade,
          useValue: { resolveForOwner },
        },
        {
          provide: ReviewRepository,
          useValue: { listByEstablishment },
        },
      ],
    }).compile();

    useCase = moduleRef.get(ListEstablishmentReviewsUseCase);
  });

  it('returns paginated reviews when scope is valid', async () => {
    const review = new EstablishmentReview({
      establishmentId,
      rating: 5,
      authorDisplayName: 'Maria',
    });
    listByEstablishment.mockResolvedValue({ items: [review], total: 1 });

    const result = await useCase.execute({
      establishmentId,
      ownerId,
      cityId,
      page: 1,
      limit: 10,
      replyStatus: 'UNANSWERED',
      rating: 5,
      sortOrder: 'desc',
    });

    expect('data' in result).toBe(true);
    if ('data' in result) {
      expect(result.data).toHaveLength(1);
      expect(result.meta.total).toBe(1);
    }
    expect(listByEstablishment).toHaveBeenCalledWith({
      establishmentId,
      page: 1,
      limit: 10,
      replyStatus: 'UNANSWERED',
      rating: 5,
      sortOrder: 'desc',
    });
  });

  it('propagates establishment scope failures without querying reviews', async () => {
    resolveForOwner.mockResolvedValue({
      success: false,
      reason: ESTABLISHMENT_FORBIDDEN_REASON,
    });

    const result = await useCase.execute({ establishmentId, ownerId, cityId });

    expect(result).toEqual({
      success: false,
      reason: ESTABLISHMENT_FORBIDDEN_REASON,
    });
    expect(listByEstablishment).not.toHaveBeenCalled();
  });

  it('returns not found when facade denies access', async () => {
    resolveForOwner.mockResolvedValue({
      success: false,
      reason: ESTABLISHMENT_NOT_FOUND_REASON,
    });

    const result = await useCase.execute({ establishmentId, ownerId, cityId });

    expect(result).toEqual({
      success: false,
      reason: ESTABLISHMENT_NOT_FOUND_REASON,
    });
  });
});
