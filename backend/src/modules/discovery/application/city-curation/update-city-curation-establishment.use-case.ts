import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';
import { CurationRepository } from '~/modules/discovery/domain/curation-repository.port';
import {
  DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
  DISCOVERY_CURATION_NOT_FOUND_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';

export type UpdateCityCurationEstablishmentInput = {
  cityId: string;
  establishmentId: string;
  actor: DiscoveryActor;
  categoryId?: string | null;
  services: string[];
  specialties: string[];
  attributeIds: string[];
};

export type UpdateCityCurationEstablishmentOutput =
  | { success: true; staleCount: number }
  | {
      success: false;
      reason:
        | typeof DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON
        | typeof DISCOVERY_CURATION_NOT_FOUND_REASON;
    };

@Injectable()
export class UpdateCityCurationEstablishmentUseCase extends AbstractUseCase<
  UpdateCityCurationEstablishmentInput,
  UpdateCityCurationEstablishmentOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly curationRepository: CurationRepository,
  ) {
    super();
  }

  async execute(
    input: UpdateCityCurationEstablishmentInput,
  ): Promise<UpdateCityCurationEstablishmentOutput> {
    const canAccessRequestedCity = await this.cityScopePort.canAccessCity(
      input.actor,
      input.cityId,
    );

    if (!canAccessRequestedCity) {
      return { success: false, reason: DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON };
    }

    const existing = await this.curationRepository.findCurationDetail(
      input.establishmentId,
    );

    if (!existing) {
      return { success: false, reason: DISCOVERY_CURATION_NOT_FOUND_REASON };
    }

    const canAccessEstablishmentCity = await this.cityScopePort.canAccessCity(
      input.actor,
      existing.cityId,
    );

    if (!canAccessEstablishmentCity || existing.cityId !== input.cityId) {
      return { success: false, reason: DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON };
    }

    await this.curationRepository.saveHumanCorrection({
      establishmentId: input.establishmentId,
      categoryId: input.categoryId ?? null,
      services: input.services,
      specialties: input.specialties,
      attributeIds: input.attributeIds,
    });

    const staleCount = await this.curationRepository.markStaleByEstablishmentIds(
      [input.establishmentId],
    );

    return { success: true, staleCount };
  }
}
