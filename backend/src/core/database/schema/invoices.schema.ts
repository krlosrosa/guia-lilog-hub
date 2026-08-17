import {
  date,
  index,
  numeric,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { cities } from '~/core/database/schema/cities.schema';
import { billingSchema } from '~/core/database/schema/city-prices.schema';
import { establishments } from '~/core/database/schema/establishments.schema';
import { servicePurchases } from '~/core/database/schema/service-purchases.schema';
import {
  billingTypeEnum,
  subscriptions,
} from '~/core/database/schema/subscriptions.schema';

export const invoiceStatusEnum = billingSchema.enum('invoice_status', [
  'PENDING',
  'CONFIRMED',
  'RECEIVED',
  'OVERDUE',
  'REFUNDED',
  'CANCELED',
]);

export const invoices = billingSchema.table(
  'invoices',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    asaasPaymentId: varchar('asaas_payment_id', { length: 255 })
      .notNull()
      .unique(),
    subscriptionId: uuid('subscription_id').references(() => subscriptions.id),
    servicePurchaseId: uuid('service_purchase_id').references(
      () => servicePurchases.id,
    ),
    establishmentId: uuid('establishment_id')
      .notNull()
      .references(() => establishments.id),
    cityId: uuid('city_id')
      .notNull()
      .references(() => cities.id),
    amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
    billingType: billingTypeEnum('billing_type').notNull(),
    status: invoiceStatusEnum('status').notNull(),
    dueDate: date('due_date').notNull(),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    invoiceUrl: varchar('invoice_url', { length: 2048 }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('invoices_establishment_id_due_date_idx').on(
      table.establishmentId,
      table.dueDate,
    ),
  ],
);
