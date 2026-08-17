import { sql } from 'drizzle-orm';
import {
  boolean,
  pgSchema,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const identitySchema = pgSchema('identity');

export const userRoleEnum = identitySchema.enum('user_role', [
  'SUPER_ADMIN',
  'FRANCHISEE',
  'ESTABLISHMENT_OWNER',
]);

export const authProviderEnum = identitySchema.enum('auth_provider', [
  'LOCAL',
  'GOOGLE',
]);

export const users = identitySchema.table(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    passwordHash: varchar('password_hash', { length: 255 }),
    authProvider: authProviderEnum('auth_provider').notNull().default('LOCAL'),
    externalId: varchar('external_id', { length: 255 }),
    role: userRoleEnum('role').notNull(),
    mustChangePassword: boolean('must_change_password').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('users_external_id_unique')
      .on(table.externalId)
      .where(sql`${table.externalId} is not null`),
  ],
);
