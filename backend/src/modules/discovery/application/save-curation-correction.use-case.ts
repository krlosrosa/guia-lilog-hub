import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { TaxonomyInvalidationService } from '~/modules/discovery/application/taxonomy-invalidation.service';
import { CurationRepository } from '~/modules/discovery/domain/curation-repository.port';
import { DISCOVERY_CURATION_NOT_FOUND_REASON } from '~/modules/discovery/domain/discovery-reason-codes';

export type SaveCurationCorrectionInput = {
  establishmentId: string;
  categoryId?: string | null;
  services: string[];
  specialties: string[];
  attributeIds: string[];
};

export type SaveCurationCorrectionOutput =
  | { success: true; staleCount: number }
  | { success: false; reason: typeof DISCOVERY_CURATION_NOT_FOUND_REASON };

@Injectable()
export class SaveCurationCorrectionUseCase extends AbstractUseCase<
  SaveCurationCorrectionInput,
  SaveCurationCorrectionOutput
> {
  constructor(
    private readonly curationRepository: CurationRepository,
    private readonly taxonomyInvalidationService: TaxonomyInvalidationService,
  ) {
    super();
  }

  async execute(
    input: SaveCurationCorrectionInput,
  ): Promise<SaveCurationCorrectionOutput> {
    const existing = await this.curationRepository.findCurationDetail(
      input.establishmentId,
    );
    if (!existing) {
      return { success: false, reason: DISCOVERY_CURATION_NOT_FOUND_REASON };
    }

    await this.curationRepository.saveHumanCorrection({
      establishmentId: input.establishmentId,
      categoryId: input.categoryId ?? null,
      services: input.services,
      specialties: input.specialties,
      attributeIds: input.attributeIds,
    });

    const staleCount =
      await this.taxonomyInvalidationService.invalidateEstablishments([
        input.establishmentId,
      ]);

    return { success: true, staleCount };
  }
}
