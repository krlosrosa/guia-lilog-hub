import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';
import { CurationRepository } from '~/modules/discovery/domain/curation-repository.port';
import type {
  CurationListRow,
  CurationPriority,
  Paginated,
} from '~/modules/discovery/domain/curation-repository.port';
import { DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON } from '~/modules/discovery/domain/discovery-reason-codes';

export type ListCityCurationEstablishmentsInput = {
  cityId: string;
  actor: DiscoveryActor;
  page: number;
  limit: number;
  search?: string;
  priority?: CurationPriority;
};

export type ListCityCurationEstablishmentsOutput =
  | { success: true; result: Paginated<CurationListRow> }
  | { success: false; reason: typeof DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON };

@Injectable()
export class ListCityCurationEstablishmentsUseCase extends AbstractUseCase<
  ListCityCurationEstablishmentsInput,
  ListCityCurationEstablishmentsOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly curationRepository: CurationRepository,
  ) {
    super();
  }

  async execute(
    input: ListCityCurationEstablishmentsInput,
  ): Promise<ListCityCurationEstablishmentsOutput> {
    const canAccess = await this.cityScopePort.canAccessCity(
      input.actor,
      input.cityId,
    );

    if (!canAccess) {
      return { success: false, reason: DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON };
    }

    const result = await this.curationRepository.listForCuration({
      page: input.page,
      limit: input.limit,
      search: input.search,
      cityId: input.cityId,
      priority: input.priority,
    });

    return { success: true, result };
  }
}
