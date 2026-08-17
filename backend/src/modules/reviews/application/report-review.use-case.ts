import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import type { EstablishmentScopedInput } from '~/modules/establishments/application/establishment-tenant.types';
import { EstablishmentsFacade } from '~/modules/establishments/application/facades/establishments.facade';
import {
  ESTABLISHMENT_FORBIDDEN_REASON,
  ESTABLISHMENT_NOT_FOUND_REASON,
} from '~/modules/establishments/domain/establishment-reason-codes';
import {
  REVIEW_NOT_FOUND_REASON,
  REVIEW_REPORT_ALREADY_PENDING_REASON,
  type ReviewReportReason,
} from '~/modules/reviews/domain/review-reason-codes';
import {
  ReviewReportRepository,
  type ReviewReportRecord,
} from '~/modules/reviews/domain/review-report-repository.port';
import { ReviewRepository } from '~/modules/reviews/domain/review-repository.port';

export interface ReportReviewInput extends EstablishmentScopedInput {
  reviewId: string;
  reason: ReviewReportReason;
  description?: string | null;
}

export type ReportReviewOutput =
  | { success: true; report: ReviewReportRecord }
  | { success: false; reason: typeof ESTABLISHMENT_NOT_FOUND_REASON }
  | { success: false; reason: typeof ESTABLISHMENT_FORBIDDEN_REASON }
  | { success: false; reason: typeof REVIEW_NOT_FOUND_REASON }
  | { success: false; reason: typeof REVIEW_REPORT_ALREADY_PENDING_REASON };

@Injectable()
export class ReportReviewUseCase extends AbstractUseCase<
  ReportReviewInput,
  ReportReviewOutput
> {
  constructor(
    private readonly establishmentsFacade: EstablishmentsFacade,
    private readonly reviewRepository: ReviewRepository,
    private readonly reviewReportRepository: ReviewReportRepository,
  ) {
    super();
  }

  async execute(input: ReportReviewInput): Promise<ReportReviewOutput> {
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

    const pending = await this.reviewReportRepository.findPendingByReviewId(
      input.reviewId,
    );

    if (pending) {
      return { success: false, reason: REVIEW_REPORT_ALREADY_PENDING_REASON };
    }

    const report = await this.reviewReportRepository.create({
      reviewId: input.reviewId,
      reportedByOwnerId: input.ownerId,
      reason: input.reason,
      description: input.description ?? null,
    });

    return { success: true, report };
  }
}
