import { Test } from '@nestjs/testing';

import { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';
import { ESTABLISHMENT_FORBIDDEN_REASON } from '~/modules/establishments/domain/establishment-reason-codes';
import { GetEstablishmentReviewSummaryUseCase } from '~/modules/reviews/application/get-establishment-review-summary.use-case';
import { ReviewRepository } from '~/modules/reviews/domain/review-repository.port';

describe('GetEstablishmentReviewSummaryUseCase', () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const cityId = '22222222-2222-4222-8222-222222222222';
  const establishmentId = '66666666-6666-4666-8666-666666666666';

  let useCase: GetEstablishmentReviewSummaryUseCase;
  let resolveForOwner: ReturnType<typeof vi.fn>;
  let getSummary: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    resolveForOwner = vi.fn().mockResolvedValue({ success: true });
    getSummary = vi.fn().mockResolvedValue({
      average: null,
      total: 0,
      unanswered: 0,
      distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    });

    const moduleRef = await Test.createTestingModule({
      providers: [
        GetEstablishmentReviewSummaryUseCase,
        {
          provide: EstablishmentsFacade,
          useValue: { resolveForOwner },
        },
        {
          provide: ReviewRepository,
          useValue: { getSummary },
        },
      ],
    }).compile();

    useCase = moduleRef.get(GetEstablishmentReviewSummaryUseCase);
  });

  it('returns null average when there are no reviews', async () => {
    const result = await useCase.execute({ establishmentId, ownerId, cityId });

    expect(result).toEqual({
      success: true,
      summary: {
        average: null,
        total: 0,
        unanswered: 0,
        distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      },
    });
  });

  it('does not query summary when scope is denied', async () => {
    resolveForOwner.mockResolvedValue({
      success: false,
      reason: ESTABLISHMENT_FORBIDDEN_REASON,
    });

    const result = await useCase.execute({ establishmentId, ownerId, cityId });

    expect(result.success).toBe(false);
    expect(getSummary).not.toHaveBeenCalled();
  });
});
