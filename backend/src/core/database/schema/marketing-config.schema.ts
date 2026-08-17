import {
  boolean,
  integer,
  jsonb,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { marketingSchema } from '~/core/database/schema/marketing.schema';

export const marketingAgents = marketingSchema.table(
  'agents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    key: varchar('key', { length: 64 }).notNull(),
    displayName: varchar('display_name', { length: 255 }).notNull(),
    description: varchar('description', { length: 1000 }).notNull(),
    icon: varchar('icon', { length: 64 }).notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [uniqueIndex('marketing_agents_key_unique').on(table.key)],
);

export const marketingAgentVersions = marketingSchema.table(
  'agent_versions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    agentId: uuid('agent_id')
      .notNull()
      .references(() => marketingAgents.id),
    version: integer('version').notNull(),
    instructions: text('instructions').notNull(),
    interviewPolicy: jsonb('interview_policy').notNull(),
    outputSchema: jsonb('output_schema').notNull(),
    isActive: boolean('is_active').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('marketing_agent_versions_agent_version_unique').on(
      table.agentId,
      table.version,
    ),
  ],
);

export const marketingGlobalInstructions = marketingSchema.table(
  'global_instructions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    version: integer('version').notNull(),
    content: text('content').notNull(),
    isActive: boolean('is_active').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('marketing_global_instructions_version_unique').on(
      table.version,
    ),
  ],
);
