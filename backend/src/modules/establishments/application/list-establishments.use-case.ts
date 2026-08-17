import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  buildPaginatedResult,
  normalizePagination,
  type PaginatedResult,
} from '~/common/pagination/pagination';
import type { EstablishmentTenantContext } from '~/modules/establishments/application/establishment-tenant.types';
import {
  EstablishmentRepository,
  type EstablishmentListItem,
} from '~/modules/establishments/domain/establishment-repository.port';

export interface ListEstablishmentsInput extends EstablishmentTenantContext {
  page?: number;
  limit?: number;
}

export type ListEstablishmentsOutput = PaginatedResult<EstablishmentListItem>;

@Injectable()
export class ListEstablishmentsUseCase extends AbstractUseCase<
  ListEstablishmentsInput,
  ListEstablishmentsOutput
> {
  constructor(
    private readonly establishmentRepository: EstablishmentRepository,
  ) {
    super();
  }

  async execute(
    input: ListEstablishmentsInput,
  ): Promise<ListEstablishmentsOutput> {
    const { page, limit } = normalizePagination(input.page, input.limit);

    const { items, total } = await this.establishmentRepository.list({
      ownerId: input.ownerId,
      cityId: input.cityId,
      page,
      limit,
    });

    return buildPaginatedResult(items, total, page, limit);
  }
}
