import { sql } from 'drizzle-orm';
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgSchema,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { cities } from '~/core/database/schema/cities.schema';
import { establishments } from '~/core/database/schema/establishments.schema';
import { users } from '~/core/database/schema/users.schema';

export const cinemaSchema = pgSchema('cinema');

export const cinemaAgendaStatusEnum = cinemaSchema.enum('agenda_status', [
  'DRAFT',
  'FINALIZED',
]);

export const cinemaCollectionStatusEnum = cinemaSchema.enum(
  'collection_status',
  ['PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED'],
);

export const extractionTemplateStatusEnum = cinemaSchema.enum(
  'extraction_template_status',
  ['PROPOSED', 'ACTIVE', 'SUPERSEDED', 'REJECTED'],
);

export const cinemas = cinemaSchema.table(
  'cinemas',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    cityId: uuid('city_id')
      .notNull()
      .references(() => cities.id),
    establishmentId: uuid('establishment_id').references(
      () => establishments.id,
    ),
    name: varchar('name', { length: 255 }).notNull(),
    addressLine: varchar('address_line', { length: 512 }),
    programmingUrl: varchar('programming_url', { length: 2048 }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('cinemas_city_name_unique')
      .on(table.cityId, sql`lower(${table.name})`)
      .where(sql`${table.deletedAt} IS NULL`),
    index('cinemas_city_id_idx').on(table.cityId),
    index('cinemas_establishment_id_idx').on(table.establishmentId),
  ],
);

export const weeklyAgendas = cinemaSchema.table(
  'weekly_agendas',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    cinemaId: uuid('cinema_id')
      .notNull()
      .references(() => cinemas.id),
    weekStart: date('week_start').notNull(),
    weekEnd: date('week_end').notNull(),
    status: cinemaAgendaStatusEnum('status').notNull().default('DRAFT'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('weekly_agendas_cinema_week_unique')
      .on(table.cinemaId, table.weekStart)
      .where(sql`${table.deletedAt} IS NULL`),
    index('weekly_agendas_cinema_id_idx').on(table.cinemaId),
  ],
);

export const agendaFilms = cinemaSchema.table(
  'agenda_films',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    agendaId: uuid('agenda_id')
      .notNull()
      .references(() => weeklyAgendas.id),
    title: varchar('title', { length: 512 }).notNull(),
    synopsis: text('synopsis'),
    durationMinutes: integer('duration_minutes'),
    ageRating: varchar('age_rating', { length: 32 }),
    ticketUrl: varchar('ticket_url', { length: 2048 }),
    posterKey: varchar('poster_key', { length: 512 }),
    posterSourceUrl: varchar('poster_source_url', { length: 2048 }),
    sortOrder: integer('sort_order').notNull().default(0),
    fieldSources: jsonb('field_sources').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [index('agenda_films_agenda_id_idx').on(table.agendaId)],
);

export const agendaSessions = cinemaSchema.table(
  'agenda_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    filmId: uuid('film_id')
      .notNull()
      .references(() => agendaFilms.id),
    sessionDate: date('session_date').notNull(),
    startTime: time('start_time').notNull(),
    room: varchar('room', { length: 64 }),
    format: varchar('format', { length: 64 }),
    priceFullCents: integer('price_full_cents'),
    priceHalfCents: integer('price_half_cents'),
    fieldSources: jsonb('field_sources').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    index('agenda_sessions_film_date_time_idx').on(
      table.filmId,
      table.sessionDate,
      table.startTime,
    ),
  ],
);

export const collectionRuns = cinemaSchema.table(
  'collection_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    cinemaId: uuid('cinema_id')
      .notNull()
      .references(() => cinemas.id),
    weekStart: date('week_start').notNull(),
    sourceUrl: varchar('source_url', { length: 2048 }).notNull(),
    status: cinemaCollectionStatusEnum('status').notNull().default('PENDING'),
    failureReason: varchar('failure_reason', { length: 64 }),
    filmsCount: integer('films_count'),
    sessionsCount: integer('sessions_count'),
    extractionLayer: varchar('extraction_layer', { length: 32 }),
    templateVersion: integer('template_version'),
    forceAi: boolean('force_ai').notNull().default(false),
    payload: jsonb('payload'),
    startedAt: timestamp('started_at', { withTimezone: true }),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('collection_runs_cinema_id_idx').on(table.cinemaId),
    index('collection_runs_status_idx').on(table.status),
  ],
);

export const extractionTemplates = cinemaSchema.table(
  'extraction_templates',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    cinemaId: uuid('cinema_id')
      .notNull()
      .references(() => cinemas.id),
    host: varchar('host', { length: 255 }).notNull(),
    version: integer('version').notNull(),
    status: extractionTemplateStatusEnum('status').notNull(),
    definition: jsonb('definition').notNull(),
    inducedFromRunId: uuid('induced_from_run_id').references(
      () => collectionRuns.id,
    ),
    selfCheckScore: numeric('self_check_score', {
      precision: 4,
      scale: 3,
    }).notNull(),
    successCount: integer('success_count').notNull().default(0),
    failureCount: integer('failure_count').notNull().default(0),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    proposedAt: timestamp('proposed_at', { withTimezone: true }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    approvedByUserId: uuid('approved_by_user_id').references(() => users.id),
    rejectedAt: timestamp('rejected_at', { withTimezone: true }),
    rejectedByUserId: uuid('rejected_by_user_id').references(() => users.id),
    proposedFilmsCount: integer('proposed_films_count'),
    proposedSessionsCount: integer('proposed_sessions_count'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('extraction_templates_cinema_version_unique').on(
      table.cinemaId,
      table.version,
    ),
    uniqueIndex('extraction_templates_cinema_active_unique')
      .on(table.cinemaId)
      .where(sql`${table.status} = 'ACTIVE'`),
    uniqueIndex('extraction_templates_cinema_proposed_unique')
      .on(table.cinemaId)
      .where(sql`${table.status} = 'PROPOSED'`),
    index('extraction_templates_host_idx').on(table.host),
  ],
);

export const collectionQuota = cinemaSchema.table(
  'collection_quota',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    cityId: uuid('city_id')
      .notNull()
      .references(() => cities.id),
    periodYm: varchar('period_ym', { length: 7 }).notNull(),
    collectionsCount: integer('collections_count').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('collection_quota_city_period_unique').on(
      table.cityId,
      table.periodYm,
    ),
  ],
);
