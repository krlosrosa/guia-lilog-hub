import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  buildPaginatedResult,
  normalizePagination,
  type PaginatedResult,
} from '~/common/pagination/pagination';
import type { EstablishmentScopedInput } from '~/modules/establishments/application/establishment-tenant.types';
import { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import type { EstablishmentReview } from '~/modules/reviews/domain/establishment-review.entity';
import { ReviewRepository } from '~/modules/reviews/domain/review-repository.port';

export interface ListEstablishmentReviewsInput extends EstablishmentScopedInput {
  page?: number;
  limit?: number;
  replyStatus?: 'ANSWERED' | 'UNANSWERED';
  rating?: number;
  sortOrder?: 'desc' | 'asc';
}

export type ListEstablishmentReviewsOutput =
  | PaginatedResult<EstablishmentReview>
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_FORBIDDEN_REASON };

@Injectable()
export class ListEstablishmentReviewsUseCase extends AbstractUseCase<
  ListEstablishmentReviewsInput,
  ListEstablishmentReviewsOutput
> {
  constructor(
    private readonly establishmentsFacade: EstablishmentsFacade,
    private readonly reviewRepository: ReviewRepository,
  ) {
    super();
  }

  async execute(
    input: ListEstablishmentReviewsInput,
  ): Promise<ListEstablishmentReviewsOutput> {
    const resolved = await this.establishmentsFacade.resolveForOwner({
      establishmentId: input.establishmentId,
      ownerId: input.ownerId,
      cityId: input.cityId,
    });

    if (!resolved.success) {
      return resolved;
    }

    const { page, limit } = normalizePagination(input.page, input.limit);
    const { items, total } = await this.reviewRepository.listByEstablishment({
      establishmentId: input.establishmentId,
      page,
      limit,
      replyStatus: input.replyStatus,
      rating: input.rating,
      sortOrder: input.sortOrder ?? 'desc',
    });

    return buildPaginatedResult(items, total, page, limit);
  }
}
