import {
  integer,
  jsonb,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { franchisees } from '~/core/database/schema/franchisees.schema';
import {
  marketingCampaigns,
} from '~/core/database/schema/marketing-franchisee.schema';
import { marketingSchema } from '~/core/database/schema/marketing.schema';

export const marketingPostTypeEnum = marketingSchema.enum('post_type', [
  'FEED',
  'STORIES',
  'REELS',
]);

export const marketingImageStatusEnum = marketingSchema.enum('image_status', [
  'PENDING',
  'READY',
  'FAILED',
]);

export const marketingPosts = marketingSchema.table('posts', {
  id: uuid('id').primaryKey().defaultRandom(),
  campaignId: uuid('campaign_id')
    .notNull()
    .references(() => marketingCampaigns.id),
  franchiseeId: uuid('franchisee_id')
    .notNull()
    .references(() => franchisees.id),
  type: marketingPostTypeEnum('type').notNull(),
  payload: jsonb('payload').notNull(),
  imageStatus: marketingImageStatusEnum('image_status')
    .notNull()
    .default('PENDING'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});

export const marketingPostVersions = marketingSchema.table('post_versions', {
  id: uuid('id').primaryKey().defaultRandom(),
  postId: uuid('post_id')
    .notNull()
    .references(() => marketingPosts.id),
  version: integer('version').notNull(),
  payload: jsonb('payload').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const marketingPostImages = marketingSchema.table('post_images', {
  id: uuid('id').primaryKey().defaultRandom(),
  postId: uuid('post_id')
    .notNull()
    .references(() => marketingPosts.id),
  storageKey: varchar('storage_key', { length: 512 }).notNull(),
  aspectRatio: varchar('aspect_ratio', { length: 8 }).notNull(),
  variationIndex: integer('variation_index').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
