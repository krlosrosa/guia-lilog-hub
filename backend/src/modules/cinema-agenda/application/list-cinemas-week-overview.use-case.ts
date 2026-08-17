import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { assertCinemaCityAccess } from '~/modules/cinema-agenda/application/helpers/assert-cinema-city-access';
import { CinemaCollectionQuotaService } from '~/modules/cinema-agenda/application/services/cinema-collection-quota.service';
import {
  CINEMA_AGENDA_WEEK_INVALID_REASON,
  CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import { CinemaRepository } from '~/modules/cinema-agenda/domain/cinema-repository.port';
import { isMondayWeekStart } from '~/modules/cinema-agenda/domain/cinema-week.util';
import {
  CollectionRunRepository,
  type CollectionRunStatus,
} from '~/modules/cinema-agenda/domain/collection-run-repository.port';
import { WeeklyAgendaRepository } from '~/modules/cinema-agenda/domain/weekly-agenda-repository.port';
import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';

export type ListCinemasWeekOverviewInput = {
  actor: DiscoveryActor;
  cityId: string;
  weekStart: string;
};

export type CinemaWeekOverviewItem = {
  id: string;
  name: string;
  establishmentId: string | null;
  addressLine: string | null;
  programmingUrl: string | null;
  agendaStatus: 'DRAFT' | 'FINALIZED' | 'NONE';
  filmsCount: number;
  sessionsCount: number;
  lastCollection: {
    runId: string;
    status: CollectionRunStatus;
    finishedAt: Date | null;
    extractionLayer: string | null;
    templateVersion: number | null;
  } | null;
};

export type ListCinemasWeekOverviewOutput =
  | {
      success: true;
      cinemas: CinemaWeekOverviewItem[];
      quotaUsed: number;
      quotaLimit: number;
    }
  | {
      success: false;
      reason:
        | typeof CINEMA_CITY_SCOPE_FORBIDDEN_REASON
        | typeof CINEMA_AGENDA_WEEK_INVALID_REASON;
    };

@Injectable()
export class ListCinemasWeekOverviewUseCase extends AbstractUseCase<
  ListCinemasWeekOverviewInput,
  ListCinemasWeekOverviewOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly cinemaRepository: CinemaRepository,
    private readonly weeklyAgendaRepository: WeeklyAgendaRepository,
    private readonly collectionRunRepository: CollectionRunRepository,
    private readonly quotaService: CinemaCollectionQuotaService,
  ) {
    super();
  }

  async execute(
    input: ListCinemasWeekOverviewInput,
  ): Promise<ListCinemasWeekOverviewOutput> {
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

    const cinemas = await this.cinemaRepository.listByCity(input.cityId);
    const { quotaUsed, quotaLimit } = await this.quotaService.getUsage(
      input.cityId,
    );

    const items = await Promise.all(
      cinemas.map(async (cinema) => {
        const agenda = await this.weeklyAgendaRepository.findByCinemaAndWeek(
          cinema.id,
          input.cityId,
          input.weekStart,
        );
        const lastCollection =
          await this.collectionRunRepository.findLatestByCinema(
            cinema.id,
            input.cityId,
          );

        let filmsCount = 0;
        let sessionsCount = 0;
        let agendaStatus: CinemaWeekOverviewItem['agendaStatus'] = 'NONE';

        if (agenda) {
          agendaStatus = agenda.status;
          filmsCount = agenda.films.length;
          sessionsCount = agenda.films.reduce(
            (total, film) => total + film.sessions.length,
            0,
          );
        }

        return {
          id: cinema.id,
          name: cinema.name,
          establishmentId: cinema.establishmentId,
          addressLine: cinema.addressLine,
          programmingUrl: cinema.programmingUrl,
          agendaStatus,
          filmsCount,
          sessionsCount,
          lastCollection: lastCollection
            ? {
                runId: lastCollection.id,
                status: lastCollection.status,
                finishedAt: lastCollection.finishedAt,
                extractionLayer: lastCollection.extractionLayer,
                templateVersion: lastCollection.templateVersion,
              }
            : null,
        };
      }),
    );

    return {
      success: true,
      cinemas: items,
      quotaUsed,
      quotaLimit,
    };
  }
}
