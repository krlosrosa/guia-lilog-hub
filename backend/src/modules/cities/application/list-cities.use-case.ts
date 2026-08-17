import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  buildPaginatedResult,
  normalizePagination,
  type PaginatedResult,
} from '~/common/pagination/pagination';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import type { ICityDto } from '~/modules/cities/domain/city.entity';

export interface ListCitiesInput {
  page?: number;
  limit?: number;
  search?: string;
  stateCode?: string;
  isActive?: boolean;
}

export type ListCitiesOutput = PaginatedResult<ICityDto>;

@Injectable()
export class ListCitiesUseCase extends AbstractUseCase<
  ListCitiesInput,
  ListCitiesOutput
> {
  constructor(private readonly cityRepository: CityRepository) {
    super();
  }

  async execute(input: ListCitiesInput): Promise<ListCitiesOutput> {
    const { page, limit } = normalizePagination(input.page, input.limit);

    const { items, total } = await this.cityRepository.list({
      page,
      limit,
      search: input.search,
      stateCode: input.stateCode,
      isActive: input.isActive,
    });

    const data = items.map((city) => city.toDto());

    return buildPaginatedResult(data, total, page, limit);
  }
}
