import { sql } from 'drizzle-orm';
import {
  boolean,
  pgSchema,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const geoSchema = pgSchema('geo');

export const cities = geoSchema.table(
  'cities',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 255 }).notNull(),
    stateCode: varchar('state_code', { length: 2 }).notNull(),
    slug: varchar('slug', { length: 64 }).notNull(),
    hostname: varchar('hostname', { length: 255 }),
    country: varchar('country', { length: 64 }).notNull().default('Brasil'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('cities_name_state_unique').on(
      sql`lower(${table.name})`,
      sql`upper(${table.stateCode})`,
    ),
    uniqueIndex('cities_slug_unique').on(sql`lower(${table.slug})`),
    uniqueIndex('cities_hostname_unique')
      .on(sql`lower(${table.hostname})`)
      .where(sql`${table.hostname} is not null`),
  ],
);
