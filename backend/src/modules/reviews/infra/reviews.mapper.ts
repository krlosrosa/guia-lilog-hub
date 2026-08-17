import type { EstablishmentReview } from '~/modules/reviews/domain/establishment-review.entity';
import type { ReviewReportRecord } from '~/modules/reviews/domain/review-report-repository.port';
import type { ReviewSummary } from '~/modules/reviews/domain/review-repository.port';
import type {
  ReviewDto,
  ReviewReportDto,
  ReviewSummaryDto,
} from '~/modules/reviews/infra/reviews.dto';

export function toReviewDto(review: EstablishmentReview): ReviewDto {
  return {
    id: review.id,
    rating: review.rating,
    comment: review.comment,
    authorDisplayName: review.authorDisplayName,
    createdAt: review.createdAt.toISOString(),
    replyText: review.replyText,
    repliedAt: review.repliedAt?.toISOString() ?? null,
    replyUpdatedAt: review.replyUpdatedAt?.toISOString() ?? null,
    hasPendingReport: review.hasPendingReport,
  };
}

export function toReviewSummaryDto(summary: ReviewSummary): ReviewSummaryDto {
  return {
    average: summary.average,
    total: summary.total,
    unanswered: summary.unanswered,
    distribution: {
      '1': summary.distribution[1],
      '2': summary.distribution[2],
      '3': summary.distribution[3],
      '4': summary.distribution[4],
      '5': summary.distribution[5],
    },
  };
}

export function toReviewReportDto(report: ReviewReportRecord): ReviewReportDto {
  return {
    id: report.id,
    reviewId: report.reviewId,
    reason: report.reason,
    description: report.description,
    status: report.status,
    createdAt: report.createdAt.toISOString(),
  };
}
