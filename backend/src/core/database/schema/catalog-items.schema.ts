import { boolean, numeric, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

import { billingSchema } from '~/core/database/schema/city-prices.schema';

export const catalogItemTypeEnum = billingSchema.enum('catalog_item_type', [
  'MODULE',
  'SERVICE',
]);

export const catalogItems = billingSchema.table('catalog_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  type: catalogItemTypeEnum('type').notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  description: varchar('description', { length: 1000 }),
  price: numeric('price', { precision: 10, scale: 2 }).notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});
