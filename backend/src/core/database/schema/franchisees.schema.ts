import {
  boolean,
  index,
  numeric,
  pgSchema,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { cities } from '~/core/database/schema/cities.schema';
import { users } from '~/core/database/schema/users.schema';

export const franchiseSchema = pgSchema('franchise');

export const franchisees = franchiseSchema.table('franchisees', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .unique()
    .references(() => users.id),
  name: varchar('name', { length: 255 }).notNull(),
  phone: varchar('phone', { length: 20 }).notNull(),
  commissionRate: numeric('commission_rate', {
    precision: 5,
    scale: 2,
  }).notNull(),
  isActive: boolean('is_active').notNull().default(true),
  asaasWalletId: varchar('asaas_wallet_id', { length: 36 }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
},
(table) => [
  uniqueIndex('franchisees_asaas_wallet_id_unique').on(table.asaasWalletId),
]);

export const franchiseeCities = franchiseSchema.table(
  'franchisee_cities',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    franchiseeId: uuid('franchisee_id')
      .notNull()
      .references(() => franchisees.id),
    cityId: uuid('city_id')
      .notNull()
      .references(() => cities.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('franchisee_cities_franchisee_city_unique').on(
      table.franchiseeId,
      table.cityId,
    ),
    index('franchisee_cities_city_id_idx').on(table.cityId),
  ],
);
