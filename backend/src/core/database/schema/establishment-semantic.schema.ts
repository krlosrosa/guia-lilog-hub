import {
  char,
  customType,
  index,
  integer,
  jsonb,
  primaryKey,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import {
  establishmentSchema,
} from '~/core/database/schema/establishment-owners.schema';
import { establishments } from '~/core/database/schema/establishments.schema';
import { categories } from '~/core/database/schema/taxonomy.schema';
import { attributes } from '~/core/database/schema/taxonomy.schema';

export const embeddingVector1536 = customType<{
  data: number[];
  driverData: string;
}>({
  dataType() {
    return 'vector(1536)';
  },
  toDriver(value: number[]): string {
    return `[${value.join(',')}]`;
  },
  fromDriver(value: string): number[] {
    if (typeof value !== 'string') {
      return value as unknown as number[];
    }

    const trimmed = value.trim();
    if (trimmed.startsWith('[')) {
      return JSON.parse(trimmed) as number[];
    }

    return trimmed
      .replace(/^\(/, '[')
      .replace(/\)$/, ']')
      .split(',')
      .map(Number);
  },
});

export const semanticProfileConfidenceEnum = establishmentSchema.enum(
  'semantic_profile_confidence',
  ['LOW', 'MEDIUM', 'HIGH'],
);

export const semanticProfileSourceEnum = establishmentSchema.enum(
  'semantic_profile_source',
  ['AI', 'OWNER'],
);

export const establishmentAttributeSourceEnum = establishmentSchema.enum(
  'establishment_attribute_source',
  ['OWNER', 'AI'],
);

export const embeddingIndexStatusEnum = establishmentSchema.enum(
  'embedding_index_status',
  ['PENDING', 'INDEXED', 'STALE', 'FAILED'],
);

export const establishmentSemanticProfiles = establishmentSchema.table(
  'establishment_semantic_profiles',
  {
    establishmentId: uuid('establishment_id')
      .primaryKey()
      .references(() => establishments.id),
    sourceHash: char('source_hash', { length: 64 }).notNull(),
    services: jsonb('services').notNull().default([]),
    specialties: jsonb('specialties').notNull().default([]),
    keywords: jsonb('keywords').notNull().default([]),
    suggestedCategoryId: uuid('suggested_category_id').references(
      () => categories.id,
    ),
    confidence: semanticProfileConfidenceEnum('confidence').notNull(),
    source: semanticProfileSourceEnum('source').notNull().default('AI'),
    model: varchar('model', { length: 120 }),
    generatedAt: timestamp('generated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
);

export const establishmentEmbeddings = establishmentSchema.table(
  'establishment_embeddings',
  {
    establishmentId: uuid('establishment_id')
      .primaryKey()
      .references(() => establishments.id),
    contentHash: char('content_hash', { length: 64 }).notNull(),
    embedding: embeddingVector1536('embedding').notNull(),
    model: varchar('model', { length: 120 }).notNull(),
    dimensions: integer('dimensions').notNull(),
    status: embeddingIndexStatusEnum('status').notNull().default('PENDING'),
    failureReason: varchar('failure_reason', { length: 512 }),
    indexedAt: timestamp('indexed_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('establishment_embeddings_status_idx').on(table.status),
    index('establishment_embeddings_hnsw_idx')
      .using('hnsw', table.embedding.op('vector_cosine_ops')),
  ],
);

export const establishmentAttributes = establishmentSchema.table(
  'establishment_attributes',
  {
    establishmentId: uuid('establishment_id')
      .notNull()
      .references(() => establishments.id),
    attributeId: uuid('attribute_id')
      .notNull()
      .references(() => attributes.id),
    source: establishmentAttributeSourceEnum('source').notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.establishmentId, table.attributeId],
    }),
    index('establishment_attributes_attribute_id_idx').on(table.attributeId),
  ],
);

