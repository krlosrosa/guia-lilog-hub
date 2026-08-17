import { sql } from 'drizzle-orm';
import {
  boolean,
  customType,
  index,
  jsonb,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

const geographyPoint = customType<{ data: string; driverData: string }>({
  dataType() {
    return 'geography(Point,4326)';
  },
});

import { cities } from '~/core/database/schema/cities.schema';
import {
  establishmentOwners,
  establishmentSchema,
} from '~/core/database/schema/establishment-owners.schema';
import { categories } from '~/core/database/schema/taxonomy.schema';

export const establishmentCategoryEnum = establishmentSchema.enum(
  'establishment_category',
  ['RESTAURANT', 'BEAUTY', 'HEALTH', 'FASHION', 'SERVICES', 'OTHER'],
);

export const establishmentClassificationSourceEnum = establishmentSchema.enum(
  'establishment_classification_source',
  ['OWNER', 'CURATION'],
);

export const establishments = establishmentSchema.table(
  'establishments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => establishmentOwners.id),
    cityId: uuid('city_id')
      .notNull()
      .references(() => cities.id),
    name: varchar('name', { length: 255 }).notNull(),
    slug: varchar('slug', { length: 120 }).notNull(),
    description: varchar('description', { length: 300 }),
    category: establishmentCategoryEnum('category'),
    categoryId: uuid('category_id').references(() => categories.id),
    categorySource: establishmentClassificationSourceEnum('category_source'),
    cep: varchar('cep', { length: 9 }),
    street: varchar('street', { length: 255 }),
    number: varchar('number', { length: 20 }),
    complement: varchar('complement', { length: 255 }),
    neighborhood: varchar('neighborhood', { length: 255 }),
    location: geographyPoint('location'),
    addressCity: varchar('address_city', { length: 100 }),
    addressState: varchar('address_state', { length: 2 }),
    coverPhotoKey: varchar('cover_photo_key', { length: 512 }),
    logoKey: varchar('logo_key', { length: 512 }),
    businessHours: jsonb('business_hours'),
    phone: varchar('phone', { length: 20 }),
    whatsapp: varchar('whatsapp', { length: 20 }),
    email: varchar('email', { length: 255 }),
    instagramOrSite: varchar('instagram_or_site', { length: 255 }),
    isComplete: boolean('is_complete').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    billingStatus: varchar('billing_status', { length: 20 }),
    billingEligible: boolean('billing_eligible').notNull().default(true),
    billingEligibleUntil: timestamp('billing_eligible_until', {
      withTimezone: true,
    }),
    billingStatusSource: varchar('billing_status_source', { length: 16 }),
    billingStatusUpdatedAt: timestamp('billing_status_updated_at', {
      withTimezone: true,
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('establishments_city_slug_unique').on(
      table.cityId,
      sql`lower(${table.slug})`,
    ),
    index('establishments_owner_id_idx').on(table.ownerId),
    index('establishments_vitrine_idx')
      .on(table.cityId, table.name)
      .where(
        sql`${table.isActive} = true AND ${table.isComplete} = true AND ${table.billingEligible} = true AND ${table.deletedAt} IS NULL`,
      ),
  ],
);
