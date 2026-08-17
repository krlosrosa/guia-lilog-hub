export type StarRating = 1 | 2 | 3 | 4 | 5;

export type ReviewReplyStatusFilter = 'ALL' | 'ANSWERED' | 'UNANSWERED';

export type ReviewSortOrder = 'desc' | 'asc';

export type ReviewReportReason =
  | 'OFFENSIVE'
  | 'FAKE_OR_SPAM'
  | 'NOT_A_CUSTOMER'
  | 'OTHER';

export type ReviewDto = {
  id: string;
  rating: number;
  comment: string | null;
  authorDisplayName: string;
  createdAt: string;
  replyText: string | null;
  repliedAt: string | null;
  replyUpdatedAt: string | null;
  hasPendingReport: boolean;
};

export type ReviewSummaryDto = {
  average: number | null;
  total: number;
  unanswered: number;
  distribution: Record<'1' | '2' | '3' | '4' | '5', number>;
};

export type ReviewReportDto = {
  id: string;
  reviewId: string;
  reason: string;
  description: string | null;
  status: string;
  createdAt: string;
};

export type PaginationMeta = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type PaginatedReviews = {
  data: ReviewDto[];
  meta: PaginationMeta;
};

export type ListEstablishmentReviewsInput = {
  establishmentId: string;
  page?: number;
  limit?: number;
  replyStatus?: 'ANSWERED' | 'UNANSWERED';
  rating?: StarRating;
  sortOrder?: ReviewSortOrder;
};

export type ReviewsPageData = {
  establishments: Array<{ id: string; name: string }>;
  initialEstablishmentId: string | null;
};

export type ReviewFiltersState = {
  replyStatus: ReviewReplyStatusFilter;
  rating: StarRating | 'ALL';
  sortOrder: ReviewSortOrder;
};
