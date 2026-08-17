import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { assertCinemaCityAccess } from '~/modules/cinema-agenda/application/helpers/assert-cinema-city-access';
import {
  CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
  CINEMA_NOT_FOUND_REASON,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import { CinemaRepository } from '~/modules/cinema-agenda/domain/cinema-repository.port';
import {
  ExtractionTemplateRepository,
  type ExtractionTemplateRecord,
} from '~/modules/cinema-agenda/domain/extraction/extraction-template-repository.port';
import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';

export type GetExtractionTemplateInput = {
  actor: DiscoveryActor;
  cityId: string;
  cinemaId: string;
};

export type GetExtractionTemplateOutput =
  | { success: true; template: ExtractionTemplateRecord | null }
  | {
      success: false;
      reason:
        | typeof CINEMA_CITY_SCOPE_FORBIDDEN_REASON
        | typeof CINEMA_NOT_FOUND_REASON;
    };

@Injectable()
export class GetExtractionTemplateUseCase extends AbstractUseCase<
  GetExtractionTemplateInput,
  GetExtractionTemplateOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly cinemaRepository: CinemaRepository,
    private readonly templateRepository: ExtractionTemplateRepository,
  ) {
    super();
  }

  async execute(
    input: GetExtractionTemplateInput,
  ): Promise<GetExtractionTemplateOutput> {
    const denied = await assertCinemaCityAccess(
      this.cityScopePort,
      input.actor,
      input.cityId,
    );
    if (denied) {
      return denied;
    }

    const cinema = await this.cinemaRepository.findById(
      input.cinemaId,
      input.cityId,
    );
    if (!cinema) {
      return { success: false, reason: CINEMA_NOT_FOUND_REASON };
    }

    const template = await this.templateRepository.findActiveByCinemaIdForCity(
      input.cinemaId,
      input.cityId,
    );

    return { success: true, template };
  }
}
