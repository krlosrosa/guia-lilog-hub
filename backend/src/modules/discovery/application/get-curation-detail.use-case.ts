import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { CurationRepository } from '~/modules/discovery/domain/curation-repository.port';
import type { CurationDetail } from '~/modules/discovery/domain/curation-repository.port';
import { DISCOVERY_CURATION_NOT_FOUND_REASON } from '~/modules/discovery/domain/discovery-reason-codes';

export type GetCurationDetailInput = {
  establishmentId: string;
};

export type GetCurationDetailOutput =
  | { success: true; detail: CurationDetail }
  | { success: false; reason: typeof DISCOVERY_CURATION_NOT_FOUND_REASON };

@Injectable()
export class GetCurationDetailUseCase extends AbstractUseCase<
  GetCurationDetailInput,
  GetCurationDetailOutput
> {
  constructor(private readonly curationRepository: CurationRepository) {
    super();
  }

  async execute(input: GetCurationDetailInput): Promise<GetCurationDetailOutput> {
    const detail = await this.curationRepository.findCurationDetail(
      input.establishmentId,
    );

    if (!detail) {
      return { success: false, reason: DISCOVERY_CURATION_NOT_FOUND_REASON };
    }

    return { success: true, detail };
  }
}
