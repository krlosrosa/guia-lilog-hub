import {
  integer,
  jsonb,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { franchisees } from '~/core/database/schema/franchisees.schema';
import {
  marketingAgents,
  marketingAgentVersions,
} from '~/core/database/schema/marketing-config.schema';
import { marketingSchema } from '~/core/database/schema/marketing.schema';

export const marketingCampaignStatusEnum = marketingSchema.enum(
  'campaign_status',
  ['DRAFT', 'GENERATED'],
);

export const marketingOnboardingSessionStatusEnum = marketingSchema.enum(
  'onboarding_session_status',
  ['IN_PROGRESS', 'READY', 'CONFIRMED', 'ABANDONED'],
);

export const marketingBrandProfiles = marketingSchema.table(
  'brand_profiles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    franchiseeId: uuid('franchisee_id')
      .notNull()
      .references(() => franchisees.id),
    palette: jsonb('palette').notNull(),
    brandName: varchar('brand_name', { length: 255 }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('marketing_brand_profiles_franchisee_unique').on(
      table.franchiseeId,
    ),
  ],
);

export const marketingCampaigns = marketingSchema.table(
  'campaigns',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    franchiseeId: uuid('franchisee_id')
      .notNull()
      .references(() => franchisees.id),
    agentId: uuid('agent_id')
      .notNull()
      .references(() => marketingAgents.id),
    agentVersionId: uuid('agent_version_id')
      .notNull()
      .references(() => marketingAgentVersions.id),
    title: varchar('title', { length: 255 }).notNull(),
    concept: varchar('concept', { length: 2000 }),
    status: marketingCampaignStatusEnum('status').notNull().default('DRAFT'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
);

export const marketingOnboardingSessions = marketingSchema.table(
  'onboarding_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    franchiseeId: uuid('franchisee_id')
      .notNull()
      .references(() => franchisees.id),
    agentId: uuid('agent_id')
      .notNull()
      .references(() => marketingAgents.id),
    agentVersionId: uuid('agent_version_id')
      .notNull()
      .references(() => marketingAgentVersions.id),
    campaignId: uuid('campaign_id').references(() => marketingCampaigns.id),
    answers: jsonb('answers').notNull().default([]),
    pendingQuestion: jsonb('pending_question'),
    directInstruction: varchar('direct_instruction', { length: 2000 }),
    status: marketingOnboardingSessionStatusEnum('status')
      .notNull()
      .default('IN_PROGRESS'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
);

export const marketingUsageQuota = marketingSchema.table(
  'usage_quota',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    franchiseeId: uuid('franchisee_id')
      .notNull()
      .references(() => franchisees.id),
    periodYm: varchar('period_ym', { length: 7 }).notNull(),
    aiCallsCount: integer('ai_calls_count').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('marketing_usage_quota_franchisee_period_unique').on(
      table.franchiseeId,
      table.periodYm,
    ),
  ],
);
