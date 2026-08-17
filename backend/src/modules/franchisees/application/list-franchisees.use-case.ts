import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  buildPaginatedResult,
  normalizePagination,
  type PaginatedResult,
} from '~/common/pagination/pagination';
import {
  FranchiseeRepository,
  type FranchiseeListItem,
} from '~/modules/franchisees/domain/franchisee-repository.port';

export interface ListFranchiseesInput {
  page?: number;
  limit?: number;
  search?: string;
  cityId?: string;
  isActive?: boolean;
}

export type ListFranchiseesOutput = PaginatedResult<FranchiseeListItem>;

@Injectable()
export class ListFranchiseesUseCase extends AbstractUseCase<
  ListFranchiseesInput,
  ListFranchiseesOutput
> {
  constructor(private readonly franchiseeRepository: FranchiseeRepository) {
    super();
  }

  async execute(input: ListFranchiseesInput): Promise<ListFranchiseesOutput> {
    const { page, limit } = normalizePagination(input.page, input.limit);

    const { items, total } = await this.franchiseeRepository.list({
      page,
      limit,
      search: input.search,
      cityId: input.cityId,
      isActive: input.isActive,
    });

    return buildPaginatedResult(items, total, page, limit);
  }
}
