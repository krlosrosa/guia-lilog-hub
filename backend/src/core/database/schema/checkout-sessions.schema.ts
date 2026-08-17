import { sql } from 'drizzle-orm';
import {
  index,
  jsonb,
  numeric,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { catalogItems } from '~/core/database/schema/catalog-items.schema';
import { cities } from '~/core/database/schema/cities.schema';
import { billingSchema } from '~/core/database/schema/city-prices.schema';
import { establishmentOwners } from '~/core/database/schema/establishment-owners.schema';
import { establishments } from '~/core/database/schema/establishments.schema';
import { subscriptions } from '~/core/database/schema/subscriptions.schema';

export const checkoutIntentEnum = billingSchema.enum('checkout_intent', [
  'BASE_SUBSCRIPTION',
  'MODULE',
  'SERVICE',
  'PAYMENT_METHOD_CHANGE',
]);

export const checkoutSessionStatusEnum = billingSchema.enum(
  'checkout_session_status',
  ['PENDING', 'PAID', 'FULFILLED', 'CANCELED', 'EXPIRED', 'FAILED'],
);

/**
 * Payment intent captured before the payer leaves for the Asaas-hosted page.
 * The Checkout API has no read endpoint, so this table is the only way to
 * rebuild session state — it is reconciled exclusively from webhooks.
 */
export const checkoutSessions = billingSchema.table(
  'checkout_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => establishmentOwners.id),
    establishmentId: uuid('establishment_id')
      .notNull()
      .references(() => establishments.id),
    cityId: uuid('city_id')
      .notNull()
      .references(() => cities.id),
    intent: checkoutIntentEnum('intent').notNull(),
    catalogItemId: uuid('catalog_item_id').references(() => catalogItems.id),
    replacesSubscriptionId: uuid('replaces_subscription_id').references(
      () => subscriptions.id,
    ),
    amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
    // Nulo na criação: não enviamos dados do pagador ao Asaas, então o cliente
    // só passa a existir quando ele preenche a página hospedada. Preenchido a
    // posteriori pelo webhook, para auditoria — nunca como âncora.
    asaasCustomerId: varchar('asaas_customer_id', { length: 255 }),
    // Null between the local insert and the answer of POST /v3/checkouts.
    asaasCheckoutId: varchar('asaas_checkout_id', { length: 255 }).unique(),
    checkoutUrl: varchar('checkout_url', { length: 2048 }),
    status: checkoutSessionStatusEnum('status').notNull(),
    splitSnapshot: jsonb('split_snapshot'),
    asaasSubscriptionId: varchar('asaas_subscription_id', { length: 255 }),
    asaasPaymentId: varchar('asaas_payment_id', { length: 255 }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    fulfilledAt: timestamp('fulfilled_at', { withTimezone: true }),
    failureReason: varchar('failure_reason', { length: 100 }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    // At most one non-terminal session per item, so that matching an incoming
    // event back to a session by customer is never ambiguous. The COALESCE
    // sentinel is required because Postgres treats NULL catalog_item_id
    // (BASE_SUBSCRIPTION, PAYMENT_METHOD_CHANGE) as distinct values.
    uniqueIndex('checkout_sessions_open_intent_unique')
      .on(
        table.establishmentId,
        table.intent,
        sql`coalesce(${table.catalogItemId}, '00000000-0000-0000-0000-000000000000'::uuid)`,
      )
      .where(sql`${table.status} IN ('PENDING', 'PAID')`),
      index('checkout_sessions_status_expires_at_idx').on(
      table.status,
      table.expiresAt,
    ),
  ],
);
