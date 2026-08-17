import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { CinemaCollectionJobEnqueuer } from '~/core/queue/cinema-collection-job.enqueuer';
import { assertCinemaCityAccess } from '~/modules/cinema-agenda/application/helpers/assert-cinema-city-access';
import { CinemaCollectionQuotaService } from '~/modules/cinema-agenda/application/services/cinema-collection-quota.service';
import {
  CINEMA_AGENDA_WEEK_INVALID_REASON,
  CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
  CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON,
  CINEMA_COLLECTION_URL_INVALID_REASON,
  CINEMA_NOT_FOUND_REASON,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import { CinemaRepository } from '~/modules/cinema-agenda/domain/cinema-repository.port';
import { isValidCollectionUrl } from '~/modules/cinema-agenda/domain/cinema-url.util';
import { isMondayWeekStart } from '~/modules/cinema-agenda/domain/cinema-week.util';
import { CollectionRunRepository } from '~/modules/cinema-agenda/domain/collection-run-repository.port';
import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';

export type StartCinemaCollectionInput = {
  actor: DiscoveryActor;
  cityId: string;
  cinemaId: string;
  weekStart: string;
  sourceUrl?: string;
  forceAi?: boolean;
};

export type StartCinemaCollectionOutput =
  | { success: true; runId: string; status: 'PENDING' }
  | {
      success: false;
      reason:
        | typeof CINEMA_CITY_SCOPE_FORBIDDEN_REASON
        | typeof CINEMA_NOT_FOUND_REASON
        | typeof CINEMA_COLLECTION_URL_INVALID_REASON
        | typeof CINEMA_AGENDA_WEEK_INVALID_REASON
        | typeof CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON;
    };

@Injectable()
export class StartCinemaCollectionUseCase extends AbstractUseCase<
  StartCinemaCollectionInput,
  StartCinemaCollectionOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly cinemaRepository: CinemaRepository,
    private readonly collectionRunRepository: CollectionRunRepository,
    private readonly quotaService: CinemaCollectionQuotaService,
    private readonly jobEnqueuer: CinemaCollectionJobEnqueuer,
  ) {
    super();
  }

  async execute(
    input: StartCinemaCollectionInput,
  ): Promise<StartCinemaCollectionOutput> {
    const denied = await assertCinemaCityAccess(
      this.cityScopePort,
      input.actor,
      input.cityId,
    );
    if (denied) {
      return denied;
    }

    if (!isMondayWeekStart(input.weekStart)) {
      return { success: false, reason: CINEMA_AGENDA_WEEK_INVALID_REASON };
    }

    const cinema = await this.cinemaRepository.findById(
      input.cinemaId,
      input.cityId,
    );
    if (!cinema) {
      return { success: false, reason: CINEMA_NOT_FOUND_REASON };
    }

    const resolvedSourceUrl =
      input.sourceUrl?.trim() || cinema.programmingUrl?.trim() || '';

    if (!isValidCollectionUrl(resolvedSourceUrl)) {
      return { success: false, reason: CINEMA_COLLECTION_URL_INVALID_REASON };
    }

    const forceAi = input.forceAi ?? false;

    if (forceAi) {
      const quotaCheck = await this.quotaService.checkAndIncrement(input.cityId);
      if (!quotaCheck.allowed) {
        return { success: false, reason: quotaCheck.reason };
      }
    }

    const run = await this.collectionRunRepository.create({
      cinemaId: input.cinemaId,
      weekStart: input.weekStart,
      sourceUrl: resolvedSourceUrl,
      forceAi,
    });

    await this.jobEnqueuer.enqueue({ runId: run.id });

    return { success: true, runId: run.id, status: 'PENDING' };
  }
}
