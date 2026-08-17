import type {
  ReviewReportReason,
  ReviewReportStatus,
} from '~/modules/reviews/domain/review-reason-codes';

export interface ReviewReportRecord {
  id: string;
  reviewId: string;
  reportedByOwnerId: string;
  reason: ReviewReportReason;
  description: string | null;
  status: ReviewReportStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateReviewReportInput {
  reviewId: string;
  reportedByOwnerId: string;
  reason: ReviewReportReason;
  description?: string | null;
}

export abstract class ReviewReportRepository {
  abstract findPendingByReviewId(
    reviewId: string,
  ): Promise<ReviewReportRecord | null>;

  abstract create(input: CreateReviewReportInput): Promise<ReviewReportRecord>;
}
