import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import type { EstablishmentScopedInput } from '~/modules/establishments/application/establishment-tenant.types';
import { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import {
  ReviewRepository,
  type ReviewSummary,
} from '~/modules/reviews/domain/review-repository.port';

export type GetEstablishmentReviewSummaryInput = EstablishmentScopedInput;

export type GetEstablishmentReviewSummaryOutput =
  | { success: true; summary: ReviewSummary }
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_FORBIDDEN_REASON };

@Injectable()
export class GetEstablishmentReviewSummaryUseCase extends AbstractUseCase<
  GetEstablishmentReviewSummaryInput,
  GetEstablishmentReviewSummaryOutput
> {
  constructor(
    private readonly establishmentsFacade: EstablishmentsFacade,
    private readonly reviewRepository: ReviewRepository,
  ) {
    super();
  }

  async execute(
    input: GetEstablishmentReviewSummaryInput,
  ): Promise<GetEstablishmentReviewSummaryOutput> {
    const resolved = await this.establishmentsFacade.resolveForOwner(input);

    if (!resolved.success) {
      return resolved;
    }

    const summary = await this.reviewRepository.getSummary(
      input.establishmentId,
    );

    return { success: true, summary };
  }
}
