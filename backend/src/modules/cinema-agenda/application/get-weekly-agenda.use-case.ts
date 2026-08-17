import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { assertCinemaCityAccess } from '~/modules/cinema-agenda/application/helpers/assert-cinema-city-access';
import {
  CINEMA_AGENDA_NOT_FOUND_REASON,
  CINEMA_AGENDA_WEEK_INVALID_REASON,
  CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
  CINEMA_NOT_FOUND_REASON,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import { CinemaRepository } from '~/modules/cinema-agenda/domain/cinema-repository.port';
import { isMondayWeekStart } from '~/modules/cinema-agenda/domain/cinema-week.util';
import {
  WeeklyAgendaRepository,
  type WeeklyAgendaRecord,
} from '~/modules/cinema-agenda/domain/weekly-agenda-repository.port';
import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';

export type GetWeeklyAgendaInput = {
  actor: DiscoveryActor;
  cityId: string;
  cinemaId: string;
  weekStart: string;
};

export type GetWeeklyAgendaOutput =
  | { success: true; agenda: WeeklyAgendaRecord }
  | {
      success: false;
      reason:
        | typeof CINEMA_CITY_SCOPE_FORBIDDEN_REASON
        | typeof CINEMA_NOT_FOUND_REASON
        | typeof CINEMA_AGENDA_WEEK_INVALID_REASON
        | typeof CINEMA_AGENDA_NOT_FOUND_REASON;
    };

@Injectable()
export class GetWeeklyAgendaUseCase extends AbstractUseCase<
  GetWeeklyAgendaInput,
  GetWeeklyAgendaOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly cinemaRepository: CinemaRepository,
    private readonly weeklyAgendaRepository: WeeklyAgendaRepository,
  ) {
    super();
  }

  async execute(input: GetWeeklyAgendaInput): Promise<GetWeeklyAgendaOutput> {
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

    const agenda = await this.weeklyAgendaRepository.findByCinemaAndWeek(
      input.cinemaId,
      input.cityId,
      input.weekStart,
    );

    if (!agenda) {
      return { success: false, reason: CINEMA_AGENDA_NOT_FOUND_REASON };
    }

    return { success: true, agenda };
  }
}
