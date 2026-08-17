import { numeric, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

import { catalogItems } from '~/core/database/schema/catalog-items.schema';
import { billingSchema } from '~/core/database/schema/city-prices.schema';
import { establishments } from '~/core/database/schema/establishments.schema';
import { billingTypeEnum } from '~/core/database/schema/subscriptions.schema';

export const servicePurchaseStatusEnum = billingSchema.enum(
  'service_purchase_status',
  ['PENDING_PAYMENT', 'PAID', 'CANCELED'],
);

export const servicePurchases = billingSchema.table('service_purchases', {
  id: uuid('id').primaryKey().defaultRandom(),
  establishmentId: uuid('establishment_id')
    .notNull()
    .references(() => establishments.id),
  catalogItemId: uuid('catalog_item_id')
    .notNull()
    .references(() => catalogItems.id),
  price: numeric('price', { precision: 10, scale: 2 }).notNull(),
  billingType: billingTypeEnum('billing_type').notNull(),
  status: servicePurchaseStatusEnum('status').notNull(),
  asaasPaymentId: varchar('asaas_payment_id', { length: 255 })
    .notNull()
    .unique(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
