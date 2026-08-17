import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  primaryKey,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { cities } from '~/core/database/schema/cities.schema';
import { establishmentSchema } from '~/core/database/schema/establishment-owners.schema';

export const taxonomySynonymKindEnum = establishmentSchema.enum(
  'taxonomy_synonym_kind',
  ['CATEGORY', 'ATTRIBUTE'],
);

export const categories = establishmentSchema.table(
  'categories',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    parentId: uuid('parent_id'),
    cityId: uuid('city_id').references(() => cities.id),
    slug: varchar('slug', { length: 120 }).notNull(),
    name: varchar('name', { length: 255 }).notNull(),
    legacyEnum: varchar('legacy_enum', { length: 32 }),
    sortOrder: integer('sort_order').notNull().default(0),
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
    uniqueIndex('categories_global_slug_unique')
      .on(sql`lower(${table.slug})`)
      .where(sql`${table.cityId} IS NULL`),
    uniqueIndex('categories_city_slug_unique')
      .on(table.cityId, sql`lower(${table.slug})`)
      .where(sql`${table.cityId} IS NOT NULL`),
    index('categories_parent_id_idx').on(table.parentId),
    index('categories_legacy_enum_idx').on(table.legacyEnum),
    index('categories_city_id_idx').on(table.cityId),
  ],
);

export const attributes = establishmentSchema.table(
  'attributes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    cityId: uuid('city_id').references(() => cities.id),
    slug: varchar('slug', { length: 120 }).notNull(),
    name: varchar('name', { length: 255 }).notNull(),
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
    uniqueIndex('attributes_global_slug_unique')
      .on(sql`lower(${table.slug})`)
      .where(sql`${table.cityId} IS NULL`),
    uniqueIndex('attributes_city_slug_unique')
      .on(table.cityId, sql`lower(${table.slug})`)
      .where(sql`${table.cityId} IS NOT NULL`),
  ],
);

export const taxonomySynonyms = establishmentSchema.table(
  'taxonomy_synonyms',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kind: taxonomySynonymKindEnum('kind').notNull(),
    targetId: uuid('target_id').notNull(),
    cityId: uuid('city_id').references(() => cities.id),
    term: varchar('term', { length: 255 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('taxonomy_synonyms_global_kind_target_term_unique')
      .on(table.kind, table.targetId, sql`lower(${table.term})`)
      .where(sql`${table.cityId} IS NULL`),
    uniqueIndex('taxonomy_synonyms_city_kind_target_term_unique')
      .on(table.cityId, table.kind, table.targetId, sql`lower(${table.term})`)
      .where(sql`${table.cityId} IS NOT NULL`),
    index('taxonomy_synonyms_target_id_idx').on(table.targetId),
  ],
);

export const cityTaxonomyActivations = establishmentSchema.table(
  'city_taxonomy_activations',
  {
    cityId: uuid('city_id')
      .notNull()
      .references(() => cities.id),
    targetKind: taxonomySynonymKindEnum('target_kind').notNull(),
    targetId: uuid('target_id').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({
      name: 'city_taxonomy_activations_pk',
      columns: [table.cityId, table.targetKind, table.targetId],
    }),
    index('city_taxonomy_activations_target_idx').on(
      table.targetKind,
      table.targetId,
    ),
  ],
);

export const categoryAttributes = establishmentSchema.table(
  'category_attributes',
  {
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id),
    attributeId: uuid('attribute_id')
      .notNull()
      .references(() => attributes.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({
      name: 'category_attributes_pk',
      columns: [table.categoryId, table.attributeId],
    }),
    index('category_attributes_attribute_id_idx').on(table.attributeId),
  ],
);
