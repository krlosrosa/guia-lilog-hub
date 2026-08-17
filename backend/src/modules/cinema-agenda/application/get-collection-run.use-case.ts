import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { assertCinemaCityAccess } from '~/modules/cinema-agenda/application/helpers/assert-cinema-city-access';
import { toProposedTemplateSummary } from '~/modules/cinema-agenda/application/helpers/proposed-template-summary';
import {
  CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
  CINEMA_COLLECTION_RUN_NOT_FOUND_REASON,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import {
  CollectionRunRepository,
  type CollectionRunRecord,
} from '~/modules/cinema-agenda/domain/collection-run-repository.port';
import {
  ExtractionTemplateRepository,
  type ProposedTemplateSummary,
} from '~/modules/cinema-agenda/domain/extraction/extraction-template-repository.port';
import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';

export type GetCollectionRunInput = {
  actor: DiscoveryActor;
  cityId: string;
  runId: string;
};

export type CollectionRunWithProposed = CollectionRunRecord & {
  proposedTemplate: ProposedTemplateSummary | null;
};

export type GetCollectionRunOutput =
  | {
      success: true;
      run: CollectionRunWithProposed;
    }
  | {
      success: false;
      reason:
        | typeof CINEMA_CITY_SCOPE_FORBIDDEN_REASON
        | typeof CINEMA_COLLECTION_RUN_NOT_FOUND_REASON;
    };

@Injectable()
export class GetCollectionRunUseCase extends AbstractUseCase<
  GetCollectionRunInput,
  GetCollectionRunOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly collectionRunRepository: CollectionRunRepository,
    private readonly templateRepository: ExtractionTemplateRepository,
  ) {
    super();
  }

  async execute(input: GetCollectionRunInput): Promise<GetCollectionRunOutput> {
    const denied = await assertCinemaCityAccess(
      this.cityScopePort,
      input.actor,
      input.cityId,
    );
    if (denied) {
      return denied;
    }

    const run = await this.collectionRunRepository.findById(
      input.runId,
      input.cityId,
    );

    if (!run) {
      return {
        success: false,
        reason: CINEMA_COLLECTION_RUN_NOT_FOUND_REASON,
      };
    }

    const proposed = await this.templateRepository.findProposedByInducedRunId(
      run.id,
    );

    return {
      success: true,
      run: {
        ...run,
        proposedTemplate: proposed ? toProposedTemplateSummary(proposed) : null,
      },
    };
  }
}
