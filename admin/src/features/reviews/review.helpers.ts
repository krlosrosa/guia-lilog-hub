import type { ReviewFiltersState, ReviewSummaryDto } from '~/features/reviews/review.types';

export function formatAverageRating(average: number | null): string | null {
  if (average === null) {
    return null;
  }

  return average.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

export function buildStarRatingAriaLabel(rating: number): string {
  return `${rating} de 5 estrelas`;
}

export function formatReviewDate(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso));
}

export function hasActiveReviewFilters(filters: ReviewFiltersState): boolean {
  return (
    filters.replyStatus !== 'ALL' ||
    filters.rating !== 'ALL' ||
    filters.sortOrder !== 'desc'
  );
}

export function buildDefaultReviewFilters(): ReviewFiltersState {
  return {
    replyStatus: 'ALL',
    rating: 'ALL',
    sortOrder: 'desc',
  };
}

export function resolveReviewCardVariant(review: {
  replyText: string | null;
  hasPendingReport: boolean;
}): 'pending' | 'responded' | 'reported' {
  if (review.hasPendingReport) {
    return 'reported';
  }

  if (review.replyText) {
    return 'responded';
  }

  return 'pending';
}

export function computeDistributionPercent(
  count: number,
  total: number,
): number {
  if (total <= 0) {
    return 0;
  }

  return Math.round((count / total) * 100);
}

export function isEmptyReviewSummary(summary: ReviewSummaryDto): boolean {
  return summary.total === 0;
}

export function mapReportReasonToAnalytics(
  reason: ReviewReportReasonAnalyticsInput,
): 'offensive' | 'fake_or_spam' | 'not_a_customer' | 'other' {
  const map = {
    OFFENSIVE: 'offensive',
    FAKE_OR_SPAM: 'fake_or_spam',
    NOT_A_CUSTOMER: 'not_a_customer',
    OTHER: 'other',
  } as const;

  return map[reason];
}

type ReviewReportReasonAnalyticsInput =
  | 'OFFENSIVE'
  | 'FAKE_OR_SPAM'
  | 'NOT_A_CUSTOMER'
  | 'OTHER';

export const REVIEW_REPLY_MAX_LENGTH = 1000;
