import { Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { establishmentReviewReports } from '~/core/database/schema/establishment-reviews.schema';
import {
  ReviewReportRepository,
  type CreateReviewReportInput,
  type ReviewReportRecord,
} from '~/modules/reviews/domain/review-report-repository.port';

@Injectable()
export class DrizzleReviewReportRepository extends ReviewReportRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findPendingByReviewId(
    reviewId: string,
  ): Promise<ReviewReportRecord | null> {
    const rows = await this.drizzleService.db
      .select()
      .from(establishmentReviewReports)
      .where(
        and(
          eq(establishmentReviewReports.reviewId, reviewId),
          eq(establishmentReviewReports.status, 'PENDING'),
          isNull(establishmentReviewReports.deletedAt),
        ),
      )
      .limit(1);

    const row = rows[0];
    return row ? this.toRecord(row) : null;
  }

  async create(input: CreateReviewReportInput): Promise<ReviewReportRecord> {
    const rows = await this.drizzleService.db
      .insert(establishmentReviewReports)
      .values({
        reviewId: input.reviewId,
        reportedByOwnerId: input.reportedByOwnerId,
        reason: input.reason,
        description: input.description ?? null,
        status: 'PENDING',
      })
      .returning();

    const row = rows[0];
    if (!row) {
      throw new Error('Failed to create review report');
    }

    return this.toRecord(row);
  }

  private toRecord(
    row: typeof establishmentReviewReports.$inferSelect,
  ): ReviewReportRecord {
    return {
      id: row.id,
      reviewId: row.reviewId,
      reportedByOwnerId: row.reportedByOwnerId,
      reason: row.reason,
      description: row.description,
      status: row.status,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
