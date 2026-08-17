import { index, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

import {
  assistantSchema,
  messagingChannels,
} from '~/core/database/schema/assistant-channels.schema';
import { cities } from '~/core/database/schema/cities.schema';

export const assistantConversationStatusEnum = assistantSchema.enum(
  'assistant_conversation_status',
  ['ACTIVE', 'EXPIRED'],
);

export const assistantConversations = assistantSchema.table(
  'assistant_conversations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    cityId: uuid('city_id')
      .notNull()
      .references(() => cities.id),
    channelId: uuid('channel_id').references(() => messagingChannels.id),
    senderRef: varchar('sender_ref', { length: 255 }).notNull(),
    status: assistantConversationStatusEnum('status')
      .notNull()
      .default('ACTIVE'),
    startedAt: timestamp('started_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastActivityAt: timestamp('last_activity_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('assistant_conversations_channel_sender_idx').on(
      table.channelId,
      table.senderRef,
    ),
  ],
);
