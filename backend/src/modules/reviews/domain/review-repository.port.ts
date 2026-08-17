import type { EstablishmentReview } from '~/modules/reviews/domain/establishment-review.entity';

export interface ListReviewsQuery {
  establishmentId: string;
  page: number;
  limit: number;
  replyStatus?: 'ANSWERED' | 'UNANSWERED';
  rating?: number;
  sortOrder: 'desc' | 'asc';
}

export interface ReviewSummary {
  average: number | null;
  total: number;
  unanswered: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

export abstract class ReviewRepository {
  abstract listByEstablishment(
    query: ListReviewsQuery,
  ): Promise<{ items: EstablishmentReview[]; total: number }>;

  abstract getSummary(establishmentId: string): Promise<ReviewSummary>;

  abstract findByIdForEstablishment(
    id: string,
    establishmentId: string,
  ): Promise<EstablishmentReview | null>;

  abstract saveReply(review: EstablishmentReview): Promise<void>;
}
