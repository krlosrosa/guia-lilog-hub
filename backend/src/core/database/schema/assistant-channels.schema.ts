import {
  boolean,
  jsonb,
  pgSchema,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { cities } from '~/core/database/schema/cities.schema';

export const assistantSchema = pgSchema('assistant');

export const messagingChannelProviderEnum = assistantSchema.enum(
  'messaging_channel_provider',
  ['LOCAL_TEST', 'META_CLOUD', 'EVOLUTION', 'OTHER'],
);

export const messagingChannels = assistantSchema.table('messaging_channels', {
  id: uuid('id').primaryKey().defaultRandom(),
  cityId: uuid('city_id')
    .notNull()
    .unique()
    .references(() => cities.id),
  provider: messagingChannelProviderEnum('provider').notNull(),
  externalId: varchar('external_id', { length: 255 }).notNull().unique(),
  credentials: jsonb('credentials').notNull().default({}),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});
