import { numeric, pgSchema, timestamp, uuid } from 'drizzle-orm/pg-core';

import { cities } from '~/core/database/schema/cities.schema';

export const billingSchema = pgSchema('billing');

export const cityPrices = billingSchema.table('city_prices', {
  id: uuid('id').primaryKey().defaultRandom(),
  cityId: uuid('city_id')
    .notNull()
    .unique()
    .references(() => cities.id),
  monthlyPrice: numeric('monthly_price', {
    precision: 10,
    scale: 2,
  }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
});
