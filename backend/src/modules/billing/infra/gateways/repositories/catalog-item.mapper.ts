import type { catalogItems } from '~/core/database/schema/catalog-items.schema';
import {
  CatalogItem,
  type CatalogItemType,
} from '~/modules/billing/domain/catalog-item.entity';

type CatalogItemRow = typeof catalogItems.$inferSelect;

export function catalogItemToEntity(row: CatalogItemRow): CatalogItem {
  return new CatalogItem({
    id: row.id,
    type: row.type as CatalogItemType,
    name: row.name,
    description: row.description,
    priceCents: Math.round(Number(row.price) * 100),
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  });
}

export function catalogItemToRow(catalogItem: CatalogItem): {
  id: string;
  type: CatalogItem['type'];
  name: string;
  description: string | null;
  price: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
} {
  return {
    id: catalogItem.id,
    type: catalogItem.type,
    name: catalogItem.name,
    description: catalogItem.description,
    price: catalogItem.price.toString(),
    isActive: catalogItem.isActive,
    createdAt: catalogItem.createdAt,
    updatedAt: catalogItem.updatedAt,
  };
}
