import { getTableColumns } from 'drizzle-orm';
import { getTableConfig } from 'drizzle-orm/pg-core';

import {
  establishmentReviewReports,
  establishmentReviews,
  reviewReportReasonEnum,
  reviewReportStatusEnum,
} from '~/core/database/schema/establishment-reviews.schema';

function indexNames(table: Parameters<typeof getTableConfig>[0]): string[] {
  return getTableConfig(table).indexes
    .map((idx) => idx.config.name)
    .filter((name): name is string => name !== undefined);
}

describe('establishment reviews schema', () => {
  it('defines establishment_reviews columns required by techspec', () => {
    const columns = getTableColumns(establishmentReviews);
    expect(columns.establishmentId).toBeDefined();
    expect(columns.rating).toBeDefined();
    expect(columns.comment).toBeDefined();
    expect(columns.authorDisplayName).toBeDefined();
    expect(columns.authorContact).toBeDefined();
    expect(columns.replyText).toBeDefined();
    expect(columns.repliedAt).toBeDefined();
    expect(columns.replyUpdatedAt).toBeDefined();
    expect(columns.deletedAt).toBeDefined();
  });

  it('defines establishment_reviews list and summary indexes', () => {
    expect(indexNames(establishmentReviews)).toEqual(
      expect.arrayContaining([
        'establishment_reviews_establishment_created_idx',
        'establishment_reviews_establishment_rating_idx',
      ]),
    );
  });

  it('defines establishment_review_reports columns required by techspec', () => {
    const columns = getTableColumns(establishmentReviewReports);
    expect(columns.reviewId).toBeDefined();
    expect(columns.reportedByOwnerId).toBeDefined();
    expect(columns.reason).toBeDefined();
    expect(columns.description).toBeDefined();
    expect(columns.status).toBeDefined();
    expect(columns.deletedAt).toBeDefined();
  });

  it('defines partial unique index for pending reports per review', () => {
    expect(indexNames(establishmentReviewReports)).toContain(
      'establishment_review_reports_pending_review_unique',
    );
  });

  it('defines review report enums with expected values', () => {
    expect(reviewReportReasonEnum.enumValues).toEqual([
      'OFFENSIVE',
      'FAKE_OR_SPAM',
      'NOT_A_CUSTOMER',
      'OTHER',
    ]);
    expect(reviewReportStatusEnum.enumValues).toEqual([
      'PENDING',
      'ACCEPTED',
      'REJECTED',
    ]);
  });
});
