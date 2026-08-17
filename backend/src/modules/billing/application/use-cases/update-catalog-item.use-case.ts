import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { CATALOG_ITEM_NOT_FOUND_REASON } from '~/modules/billing/domain/billing-reason-codes';
import { CatalogItemRepository } from '~/modules/billing/domain/catalog-item-repository.port';
import type { ICatalogItemDto } from '~/modules/billing/domain/catalog-item.entity';

export interface UpdateCatalogItemInput {
  id: string;
  name?: string;
  description?: string | null;
  price?: number;
  isActive?: boolean;
}

export type UpdateCatalogItemOutput =
  | { success: true; catalogItem: ICatalogItemDto }
  | { success: false; reason: typeof CATALOG_ITEM_NOT_FOUND_REASON };

@Injectable()
export class UpdateCatalogItemUseCase extends AbstractUseCase<
  UpdateCatalogItemInput,
  UpdateCatalogItemOutput
> {
  constructor(
    private readonly catalogItemRepository: CatalogItemRepository,
  ) {
    super();
  }

  async execute(
    input: UpdateCatalogItemInput,
  ): Promise<UpdateCatalogItemOutput> {
    const item = await this.catalogItemRepository.findById(input.id);

    if (!item) {
      return { success: false, reason: CATALOG_ITEM_NOT_FOUND_REASON };
    }

    item.updateDetails({
      name: input.name,
      description: input.description,
      price: input.price,
      isActive: input.isActive,
    });

    await this.catalogItemRepository.save(item);

    return { success: true, catalogItem: item.toDto() };
  }
}
