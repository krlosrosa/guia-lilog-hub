import {
  smallint,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { establishmentSchema } from '~/core/database/schema/establishment-owners.schema';
import { establishments } from '~/core/database/schema/establishments.schema';

export const establishmentPhotos = establishmentSchema.table(
  'establishment_photos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    establishmentId: uuid('establishment_id')
      .notNull()
      .references(() => establishments.id),
    storageKey: varchar('storage_key', { length: 512 }).notNull(),
    sortOrder: smallint('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('establishment_photos_establishment_sort_unique').on(
      table.establishmentId,
      table.sortOrder,
    ),
  ],
);
