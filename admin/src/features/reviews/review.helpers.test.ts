import {
  buildDefaultReviewFilters,
  buildStarRatingAriaLabel,
  computeDistributionPercent,
  formatAverageRating,
  formatReviewDate,
  hasActiveReviewFilters,
  isEmptyReviewSummary,
  mapReportReasonToAnalytics,
  resolveReviewCardVariant,
} from '~/features/reviews/review.helpers';

describe('review.helpers', () => {
  it('formats average with one decimal in pt-BR', () => {
    expect(formatAverageRating(4.3)).toBe('4,3');
    expect(formatAverageRating(null)).toBeNull();
  });

  it('builds accessible star rating label', () => {
    expect(buildStarRatingAriaLabel(4)).toBe('4 de 5 estrelas');
  });

  it('formats review dates in pt-BR', () => {
    const formatted = formatReviewDate('2026-08-12T12:00:00.000Z');
    expect(formatted).toMatch(/2026/);
    expect(formatted).toMatch(/12/);
  });

  it('detects active filters', () => {
    expect(hasActiveReviewFilters(buildDefaultReviewFilters())).toBe(false);
    expect(
      hasActiveReviewFilters({
        ...buildDefaultReviewFilters(),
        replyStatus: 'UNANSWERED',
      }),
    ).toBe(true);
  });

  it('resolves review card variants', () => {
    expect(
      resolveReviewCardVariant({ replyText: null, hasPendingReport: false }),
    ).toBe('pending');
    expect(
      resolveReviewCardVariant({ replyText: 'Obrigado!', hasPendingReport: false }),
    ).toBe('responded');
    expect(
      resolveReviewCardVariant({ replyText: null, hasPendingReport: true }),
    ).toBe('reported');
  });

  it('computes distribution percent safely', () => {
    expect(computeDistributionPercent(3, 10)).toBe(30);
    expect(computeDistributionPercent(0, 0)).toBe(0);
  });

  it('detects empty summary', () => {
    expect(
      isEmptyReviewSummary({
        average: null,
        total: 0,
        unanswered: 0,
        distribution: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 },
      }),
    ).toBe(true);
  });

  it('maps report reason to analytics slug', () => {
    expect(mapReportReasonToAnalytics('OFFENSIVE')).toBe('offensive');
    expect(mapReportReasonToAnalytics('OTHER')).toBe('other');
  });
});
