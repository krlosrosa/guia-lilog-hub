import { sql } from 'drizzle-orm';
import {
  boolean,
  jsonb,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { assistantSchema } from '~/core/database/schema/assistant-channels.schema';
import { assistantConversations } from '~/core/database/schema/assistant-conversations.schema';

export const assistantMessageRoleEnum = assistantSchema.enum(
  'assistant_message_role',
  ['USER', 'ASSISTANT'],
);

export const assistantMessages = assistantSchema.table(
  'assistant_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => assistantConversations.id),
    role: assistantMessageRoleEnum('role').notNull(),
    text: text('text').notNull(),
    suggestedEstablishmentIds: jsonb('suggested_establishment_ids')
      .notNull()
      .default([]),
    isFallback: boolean('is_fallback').notNull().default(false),
    providerMessageId: varchar('provider_message_id', { length: 255 }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('assistant_messages_provider_message_id_unique')
      .on(table.providerMessageId)
      .where(sql`${table.providerMessageId} IS NOT NULL`),
  ],
);
