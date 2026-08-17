import { timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

import { billingSchema } from '~/core/database/schema/city-prices.schema';
import { establishmentOwners } from '~/core/database/schema/establishment-owners.schema';

export const asaasCustomers = billingSchema.table('asaas_customers', {
  id: uuid('id').primaryKey().defaultRandom(),
  ownerId: uuid('owner_id')
    .notNull()
    .unique()
    .references(() => establishmentOwners.id),
  asaasCustomerId: varchar('asaas_customer_id', { length: 255 })
    .notNull()
    .unique(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
