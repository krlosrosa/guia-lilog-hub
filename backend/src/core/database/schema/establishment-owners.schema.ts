import { boolean, pgSchema, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

import { users } from '~/core/database/schema/users.schema';

export const establishmentSchema = pgSchema('establishment');

export const establishmentOwners = establishmentSchema.table(
  'establishment_owners',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .unique()
      .references(() => users.id),
    name: varchar('name', { length: 255 }).notNull(),
    phone: varchar('phone', { length: 20 }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
);
