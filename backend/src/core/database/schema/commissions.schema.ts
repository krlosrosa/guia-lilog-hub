import { index, numeric, timestamp, uuid } from 'drizzle-orm/pg-core';

import { cities } from '~/core/database/schema/cities.schema';
import { billingSchema } from '~/core/database/schema/city-prices.schema';
import { establishments } from '~/core/database/schema/establishments.schema';
import { franchisees } from '~/core/database/schema/franchisees.schema';
import { invoices } from '~/core/database/schema/invoices.schema';

export const commissionStatusEnum = billingSchema.enum('commission_status', [
  'PENDING',
  'SETTLED',
  'REVERSED',
]);

export const commissions = billingSchema.table(
  'commissions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    invoiceId: uuid('invoice_id')
      .notNull()
      .unique()
      .references(() => invoices.id),
    franchiseeId: uuid('franchisee_id')
      .notNull()
      .references(() => franchisees.id),
    establishmentId: uuid('establishment_id')
      .notNull()
      .references(() => establishments.id),
    cityId: uuid('city_id')
      .notNull()
      .references(() => cities.id),
    rate: numeric('rate', { precision: 5, scale: 2 }).notNull(),
    baseAmount: numeric('base_amount', {
      precision: 10,
      scale: 2,
    }).notNull(),
    amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
    status: commissionStatusEnum('status').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('commissions_franchisee_id_created_at_idx').on(
      table.franchiseeId,
      table.createdAt,
    ),
  ],
);
