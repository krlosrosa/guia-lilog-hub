import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  normalizePagination,
  type PaginatedResult,
} from '~/common/pagination/pagination';
import { CatalogItemRepository } from '~/modules/billing/domain/catalog-item-repository.port';
import {
  CatalogItem,
  type CatalogItemType,
  type ICatalogItemDto,
} from '~/modules/billing/domain/catalog-item.entity';

export interface CreateCatalogItemInput {
  type: CatalogItemType;
  name: string;
  description?: string | null;
  price: number;
}

@Injectable()
export class CreateCatalogItemUseCase extends AbstractUseCase<
  CreateCatalogItemInput,
  ICatalogItemDto
> {
  constructor(
    private readonly catalogItemRepository: CatalogItemRepository,
  ) {
    super();
  }

  async execute(input: CreateCatalogItemInput): Promise<ICatalogItemDto> {
    const item = CatalogItem.createNew(input);
    await this.catalogItemRepository.save(item);
    return item.toDto();
  }
}

export interface ListCatalogItemsInput {
  page?: number;
  limit?: number;
  type?: CatalogItemType;
  isActive?: boolean;
}

@Injectable()
export class ListCatalogItemsUseCase extends AbstractUseCase<
  ListCatalogItemsInput,
  PaginatedResult<ICatalogItemDto>
> {
  constructor(
    private readonly catalogItemRepository: CatalogItemRepository,
  ) {
    super();
  }

  async execute(
    input: ListCatalogItemsInput,
  ): Promise<PaginatedResult<ICatalogItemDto>> {
    const { page, limit } = normalizePagination(input.page, input.limit);

    const result = await this.catalogItemRepository.list({
      page,
      limit,
      type: input.type,
      isActive: input.isActive,
    });

    return {
      data: result.data.map((item) => item.toDto()),
      meta: result.meta,
    };
  }
}
