import {
  integer,
  jsonb,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { billingSchema } from '~/core/database/schema/city-prices.schema';

export const webhookEventStatusEnum = billingSchema.enum('webhook_event_status', [
  'RECEIVED',
  'PROCESSED',
  'FAILED',
]);

export const webhookEvents = billingSchema.table('webhook_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  asaasEventId: varchar('asaas_event_id', { length: 255 })
    .notNull()
    .unique(),
  eventType: varchar('event_type', { length: 100 }).notNull(),
  payload: jsonb('payload').notNull(),
  status: webhookEventStatusEnum('status').notNull(),
  attempts: integer('attempts').notNull().default(0),
  error: text('error'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
