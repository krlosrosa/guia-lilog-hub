import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { assertCinemaCityAccess } from '~/modules/cinema-agenda/application/helpers/assert-cinema-city-access';
import {
  CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
  CINEMA_NOT_FOUND_REASON,
  CINEMA_TEMPLATE_NOT_PROPOSED_REASON,
  CINEMA_TEMPLATE_PROPOSAL_NOT_FOUND_REASON,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import { CinemaRepository } from '~/modules/cinema-agenda/domain/cinema-repository.port';
import { ExtractionTemplateRepository } from '~/modules/cinema-agenda/domain/extraction/extraction-template-repository.port';
import type { ExtractionTemplateRecord } from '~/modules/cinema-agenda/domain/extraction/extraction-template-repository.port';
import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';

export type ApproveExtractionTemplateInput = {
  actor: DiscoveryActor;
  cityId: string;
  cinemaId: string;
  templateId: string;
};

export type ApproveExtractionTemplateOutput =
  | { success: true; template: ExtractionTemplateRecord }
  | {
      success: false;
      reason:
        | typeof CINEMA_CITY_SCOPE_FORBIDDEN_REASON
        | typeof CINEMA_NOT_FOUND_REASON
        | typeof CINEMA_TEMPLATE_PROPOSAL_NOT_FOUND_REASON
        | typeof CINEMA_TEMPLATE_NOT_PROPOSED_REASON;
    };

@Injectable()
export class ApproveExtractionTemplateUseCase extends AbstractUseCase<
  ApproveExtractionTemplateInput,
  ApproveExtractionTemplateOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly cinemaRepository: CinemaRepository,
    private readonly templateRepository: ExtractionTemplateRepository,
  ) {
    super();
  }

  async execute(
    input: ApproveExtractionTemplateInput,
  ): Promise<ApproveExtractionTemplateOutput> {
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

    const proposed = await this.templateRepository.findProposedByCinemaIdForCity(
      input.cinemaId,
      input.cityId,
    );
    if (!proposed) {
      return {
        success: false,
        reason: CINEMA_TEMPLATE_PROPOSAL_NOT_FOUND_REASON,
      };
    }

    if (proposed.id !== input.templateId) {
      return { success: false, reason: CINEMA_TEMPLATE_NOT_PROPOSED_REASON };
    }

    const activated = await this.templateRepository.activateProposed(
      input.cinemaId,
      input.templateId,
      input.actor.userId,
    );

    if (!activated) {
      return { success: false, reason: CINEMA_TEMPLATE_NOT_PROPOSED_REASON };
    }

    return { success: true, template: activated };
  }
}
