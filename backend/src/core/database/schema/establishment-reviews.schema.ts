import { sql } from 'drizzle-orm';
import {
  check,
  index,
  smallint,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import {
  establishmentOwners,
  establishmentSchema,
} from '~/core/database/schema/establishment-owners.schema';
import { establishments } from '~/core/database/schema/establishments.schema';

export const reviewReportReasonEnum = establishmentSchema.enum(
  'review_report_reason',
  ['OFFENSIVE', 'FAKE_OR_SPAM', 'NOT_A_CUSTOMER', 'OTHER'],
);

export const reviewReportStatusEnum = establishmentSchema.enum(
  'review_report_status',
  ['PENDING', 'ACCEPTED', 'REJECTED'],
);

export const establishmentReviews = establishmentSchema.table(
  'establishment_reviews',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    establishmentId: uuid('establishment_id')
      .notNull()
      .references(() => establishments.id),
    rating: smallint('rating').notNull(),
    comment: varchar('comment', { length: 1000 }),
    authorDisplayName: varchar('author_display_name', {
      length: 120,
    }).notNull(),
    authorContact: varchar('author_contact', { length: 255 }),
    replyText: varchar('reply_text', { length: 1000 }),
    repliedAt: timestamp('replied_at', { withTimezone: true }),
    replyUpdatedAt: timestamp('reply_updated_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    check(
      'establishment_reviews_rating_check',
      sql`${table.rating} >= 1 AND ${table.rating} <= 5`,
    ),
    index('establishment_reviews_establishment_created_idx').on(
      table.establishmentId,
      table.createdAt.desc(),
    ),
    index('establishment_reviews_establishment_rating_idx').on(
      table.establishmentId,
      table.rating,
    ),
  ],
);

export const establishmentReviewReports = establishmentSchema.table(
  'establishment_review_reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reviewId: uuid('review_id')
      .notNull()
      .references(() => establishmentReviews.id),
    reportedByOwnerId: uuid('reported_by_owner_id')
      .notNull()
      .references(() => establishmentOwners.id),
    reason: reviewReportReasonEnum('reason').notNull(),
    description: varchar('description', { length: 500 }),
    status: reviewReportStatusEnum('status').notNull().default('PENDING'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('establishment_review_reports_pending_review_unique')
      .on(table.reviewId)
      .where(
        sql`${table.status} = 'PENDING' AND ${table.deletedAt} IS NULL`,
      ),
  ],
);
