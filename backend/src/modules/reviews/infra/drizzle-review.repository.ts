import { Injectable } from '@nestjs/common';
import {
  and,
  asc,
  avg,
  count,
  desc,
  eq,
  isNull,
  sql,
  type SQL,
} from 'drizzle-orm';

import { calculateSkip } from '~/common/pagination/pagination';
import { DrizzleService } from '~/core/database/drizzle.service';
import {
  establishmentReviewReports,
  establishmentReviews,
} from '~/core/database/schema/establishment-reviews.schema';
import { EstablishmentReview } from '~/modules/reviews/domain/establishment-review.entity';
import {
  ReviewRepository,
  type ListReviewsQuery,
  type ReviewSummary,
} from '~/modules/reviews/domain/review-repository.port';

type ReviewRow = typeof establishmentReviews.$inferSelect & {
  hasPendingReport: boolean;
};

@Injectable()
export class DrizzleReviewRepository extends ReviewRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async listByEstablishment(
    query: ListReviewsQuery,
  ): Promise<{ items: EstablishmentReview[]; total: number }> {
    const conditions = this.buildListConditions(query);

    const [totalRow] = await this.drizzleService.db
      .select({ total: count() })
      .from(establishmentReviews)
      .where(conditions);

    const orderBy =
      query.sortOrder === 'asc'
        ? asc(establishmentReviews.createdAt)
        : desc(establishmentReviews.createdAt);

    const rows = await this.drizzleService.db
      .select({
        review: establishmentReviews,
        hasPendingReport: sql<boolean>`exists (
          select 1
          from ${establishmentReviewReports}
          where ${establishmentReviewReports.reviewId} = ${establishmentReviews.id}
            and ${establishmentReviewReports.status} = 'PENDING'
            and ${establishmentReviewReports.deletedAt} is null
        )`.as('has_pending_report'),
      })
      .from(establishmentReviews)
      .where(conditions)
      .orderBy(orderBy)
      .limit(query.limit)
      .offset(calculateSkip(query.page, query.limit));

    return {
      items: rows.map((row) =>
        this.toEntity({ ...row.review, hasPendingReport: row.hasPendingReport }),
      ),
      total: Number(totalRow?.total ?? 0),
    };
  }

  async getSummary(establishmentId: string): Promise<ReviewSummary> {
    const [aggregateRow] = await this.drizzleService.db
      .select({
        average: avg(establishmentReviews.rating),
        total: count(),
        unanswered: sql<number>`count(*) filter (where ${establishmentReviews.replyText} is null)`,
      })
      .from(establishmentReviews)
      .where(
        and(
          eq(establishmentReviews.establishmentId, establishmentId),
          isNull(establishmentReviews.deletedAt),
        ),
      );

    const distributionRows = await this.drizzleService.db
      .select({
        rating: establishmentReviews.rating,
        total: count(),
      })
      .from(establishmentReviews)
      .where(
        and(
          eq(establishmentReviews.establishmentId, establishmentId),
          isNull(establishmentReviews.deletedAt),
        ),
      )
      .groupBy(establishmentReviews.rating);

    const distribution: ReviewSummary['distribution'] = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    };

    for (const row of distributionRows) {
      const rating = Number(row.rating) as 1 | 2 | 3 | 4 | 5;
      if (rating >= 1 && rating <= 5) {
        distribution[rating] = Number(row.total);
      }
    }

    const total = Number(aggregateRow?.total ?? 0);

    return {
      average:
        total === 0 || aggregateRow?.average == null
          ? null
          : Number(aggregateRow.average),
      total,
      unanswered: Number(aggregateRow?.unanswered ?? 0),
      distribution,
    };
  }

  async findByIdForEstablishment(
    id: string,
    establishmentId: string,
  ): Promise<EstablishmentReview | null> {
    const rows = await this.drizzleService.db
      .select({
        review: establishmentReviews,
        hasPendingReport: sql<boolean>`exists (
          select 1
          from ${establishmentReviewReports}
          where ${establishmentReviewReports.reviewId} = ${establishmentReviews.id}
            and ${establishmentReviewReports.status} = 'PENDING'
            and ${establishmentReviewReports.deletedAt} is null
        )`.as('has_pending_report'),
      })
      .from(establishmentReviews)
      .where(
        and(
          eq(establishmentReviews.id, id),
          eq(establishmentReviews.establishmentId, establishmentId),
          isNull(establishmentReviews.deletedAt),
        ),
      )
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.toEntity({
      ...row.review,
      hasPendingReport: row.hasPendingReport,
    });
  }

  async saveReply(review: EstablishmentReview): Promise<void> {
    await this.drizzleService.db
      .update(establishmentReviews)
      .set({
        replyText: review.replyText,
        repliedAt: review.repliedAt,
        replyUpdatedAt: review.replyUpdatedAt,
        updatedAt: review.updatedAt,
      })
      .where(eq(establishmentReviews.id, review.id));
  }

  private buildListConditions(query: ListReviewsQuery): SQL | undefined {
    const parts: SQL[] = [
      eq(establishmentReviews.establishmentId, query.establishmentId),
      isNull(establishmentReviews.deletedAt),
    ];

    if (query.replyStatus === 'ANSWERED') {
      parts.push(sql`${establishmentReviews.replyText} is not null`);
    } else if (query.replyStatus === 'UNANSWERED') {
      parts.push(isNull(establishmentReviews.replyText));
    }

    if (query.rating !== undefined) {
      parts.push(eq(establishmentReviews.rating, query.rating));
    }

    return and(...parts);
  }

  private toEntity(row: ReviewRow): EstablishmentReview {
    return new EstablishmentReview({
      id: row.id,
      establishmentId: row.establishmentId,
      rating: row.rating,
      comment: row.comment,
      authorDisplayName: row.authorDisplayName,
      authorContact: row.authorContact,
      replyText: row.replyText,
      repliedAt: row.repliedAt,
      replyUpdatedAt: row.replyUpdatedAt,
      hasPendingReport: row.hasPendingReport,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      deletedAt: row.deletedAt,
    });
  }
}
