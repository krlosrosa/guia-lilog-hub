import { sql } from 'drizzle-orm';
import {
  date,
  index,
  numeric,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { catalogItems } from '~/core/database/schema/catalog-items.schema';
import { billingSchema } from '~/core/database/schema/city-prices.schema';
import { establishments } from '~/core/database/schema/establishments.schema';

export const subscriptionKindEnum = billingSchema.enum('subscription_kind', [
  'BASE',
  'MODULE',
]);

export const subscriptionStatusEnum = billingSchema.enum('subscription_status', [
  'ACTIVE',
  'GRACE',
  'SUSPENDED',
  'CANCELED',
]);

export const billingTypeEnum = billingSchema.enum('billing_type', [
  'CREDIT_CARD',
  'PIX',
]);

export const subscriptions = billingSchema.table(
  'subscriptions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    establishmentId: uuid('establishment_id')
      .notNull()
      .references(() => establishments.id),
    kind: subscriptionKindEnum('kind').notNull(),
    catalogItemId: uuid('catalog_item_id').references(() => catalogItems.id),
    status: subscriptionStatusEnum('status').notNull(),
    billingType: billingTypeEnum('billing_type').notNull(),
    contractedPrice: numeric('contracted_price', {
      precision: 10,
      scale: 2,
    }).notNull(),
    nextDueDate: date('next_due_date'),
    graceEndsAt: date('grace_ends_at'),
    paidUntil: date('paid_until'),
    asaasSubscriptionId: varchar('asaas_subscription_id', { length: 255 })
      .notNull()
      .unique(),
    cardBrand: varchar('card_brand', { length: 50 }),
    cardLast4: varchar('card_last4', { length: 4 }),
    canceledAt: timestamp('canceled_at', { withTimezone: true }),
    cancellationReason: varchar('cancellation_reason', { length: 80 }),
    cancellationNotes: varchar('cancellation_notes', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('subscriptions_base_active_unique')
      .on(table.establishmentId)
      .where(
        sql`${table.kind} = 'BASE' AND ${table.status} <> 'CANCELED'`,
      ),
    uniqueIndex('subscriptions_module_active_unique')
      .on(table.establishmentId, table.catalogItemId)
      .where(
        sql`${table.kind} = 'MODULE' AND ${table.status} <> 'CANCELED'`,
      ),
    index('subscriptions_establishment_id_idx').on(table.establishmentId),
  ],
);
