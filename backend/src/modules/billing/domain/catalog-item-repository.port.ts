import type { PaginatedResult } from '~/common/pagination/pagination';
import type {
  CatalogItem,
  CatalogItemType,
} from '~/modules/billing/domain/catalog-item.entity';

export interface ListCatalogItemsQuery {
  page: number;
  limit: number;
  type?: CatalogItemType;
  isActive?: boolean;
}

export abstract class CatalogItemRepository {
  abstract findById(id: string): Promise<CatalogItem | null>;

  abstract save(catalogItem: CatalogItem): Promise<void>;

  abstract list(
    query: ListCatalogItemsQuery,
  ): Promise<PaginatedResult<CatalogItem>>;
}
