import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import type { EstablishmentScopedInput } from '~/modules/establishments/application/establishment-tenant.types';
import { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import type { EstablishmentReview } from '~/modules/reviews/domain/establishment-review.entity';
import {
  REVIEW_NOT_FOUND_REASON,
  REVIEW_REPLY_INVALID_REASON,
  REVIEW_REPLY_NOT_FOUND_REASON,
} from '~/modules/reviews/domain/review-reason-codes';
import { ReviewRepository } from '~/modules/reviews/domain/review-repository.port';

export interface UpdateReviewReplyInput extends EstablishmentScopedInput {
  reviewId: string;
  replyText: string;
}

export type UpdateReviewReplyOutput =
  | { success: true; review: EstablishmentReview }
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_FORBIDDEN_REASON }
  | { success: false; reason: typeof REVIEW_NOT_FOUND_REASON }
  | { success: false; reason: typeof REVIEW_REPLY_NOT_FOUND_REASON }
  | { success: false; reason: typeof REVIEW_REPLY_INVALID_REASON };

@Injectable()
export class UpdateReviewReplyUseCase extends AbstractUseCase<
  UpdateReviewReplyInput,
  UpdateReviewReplyOutput
> {
  constructor(
    private readonly establishmentsFacade: EstablishmentsFacade,
    private readonly reviewRepository: ReviewRepository,
  ) {
    super();
  }

  async execute(input: UpdateReviewReplyInput): Promise<UpdateReviewReplyOutput> {
    const resolved = await this.establishmentsFacade.resolveForOwner(input);
    if (!resolved.success) {
      return resolved;
    }

    const review = await this.reviewRepository.findByIdForEstablishment(
      input.reviewId,
      input.establishmentId,
    );

    if (!review) {
      return { success: false, reason: REVIEW_NOT_FOUND_REASON };
    }

    const editResult = review.editReply(input.replyText);
    if (!editResult.ok) {
      if (editResult.reason === REVIEW_REPLY_NOT_FOUND_REASON) {
        return { success: false, reason: REVIEW_REPLY_NOT_FOUND_REASON };
      }
      return { success: false, reason: REVIEW_REPLY_INVALID_REASON };
    }

    await this.reviewRepository.saveReply(review);
    return { success: true, review };
  }
}
