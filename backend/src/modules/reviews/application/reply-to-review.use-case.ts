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
  REVIEW_ALREADY_ANSWERED_REASON,
  REVIEW_NOT_FOUND_REASON,
  REVIEW_REPLY_INVALID_REASON,
} from '~/modules/reviews/domain/review-reason-codes';
import { ReviewRepository } from '~/modules/reviews/domain/review-repository.port';

export interface ReplyToReviewInput extends EstablishmentScopedInput {
  reviewId: string;
  replyText: string;
}

export type ReplyToReviewOutput =
  | { success: true; review: EstablishmentReview }
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_FORBIDDEN_REASON }
  | { success: false; reason: typeof REVIEW_NOT_FOUND_REASON }
  | { success: false; reason: typeof REVIEW_ALREADY_ANSWERED_REASON }
  | { success: false; reason: typeof REVIEW_REPLY_INVALID_REASON };

@Injectable()
export class ReplyToReviewUseCase extends AbstractUseCase<
  ReplyToReviewInput,
  ReplyToReviewOutput
> {
  constructor(
    private readonly establishmentsFacade: EstablishmentsFacade,
    private readonly reviewRepository: ReviewRepository,
  ) {
    super();
  }

  async execute(input: ReplyToReviewInput): Promise<ReplyToReviewOutput> {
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

    const replyResult = review.reply(input.replyText);
    if (!replyResult.ok) {
      if (replyResult.reason === REVIEW_ALREADY_ANSWERED_REASON) {
        return { success: false, reason: REVIEW_ALREADY_ANSWERED_REASON };
      }
      return { success: false, reason: REVIEW_REPLY_INVALID_REASON };
    }

    await this.reviewRepository.saveReply(review);
    return { success: true, review };
  }
}
