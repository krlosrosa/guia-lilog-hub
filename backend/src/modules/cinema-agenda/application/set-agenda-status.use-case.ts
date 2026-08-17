import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { assertCinemaCityAccess } from '~/modules/cinema-agenda/application/helpers/assert-cinema-city-access';
import {
  CINEMA_AGENDA_EMPTY_REASON,
  CINEMA_AGENDA_NOT_FOUND_REASON,
  CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import {
  WeeklyAgendaRepository,
  type WeeklyAgendaRecord,
  type WeeklyAgendaStatus,
} from '~/modules/cinema-agenda/domain/weekly-agenda-repository.port';
import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';

export type SetAgendaStatusInput = {
  actor: DiscoveryActor;
  cityId: string;
  cinemaId: string;
  agendaId: string;
  status: WeeklyAgendaStatus;
};

export type SetAgendaStatusOutput =
  | { success: true; agenda: WeeklyAgendaRecord }
  | {
      success: false;
      reason:
        | typeof CINEMA_CITY_SCOPE_FORBIDDEN_REASON
        | typeof CINEMA_AGENDA_NOT_FOUND_REASON
        | typeof CINEMA_AGENDA_EMPTY_REASON;
    };

@Injectable()
export class SetAgendaStatusUseCase extends AbstractUseCase<
  SetAgendaStatusInput,
  SetAgendaStatusOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly weeklyAgendaRepository: WeeklyAgendaRepository,
  ) {
    super();
  }

  async execute(input: SetAgendaStatusInput): Promise<SetAgendaStatusOutput> {
    const denied = await assertCinemaCityAccess(
      this.cityScopePort,
      input.actor,
      input.cityId,
    );
    if (denied) {
      return denied;
    }

    const agenda = await this.weeklyAgendaRepository.findById(
      input.agendaId,
      input.cinemaId,
      input.cityId,
    );

    if (!agenda) {
      return { success: false, reason: CINEMA_AGENDA_NOT_FOUND_REASON };
    }

    if (input.status === 'FINALIZED' && agenda.films.length === 0) {
      return { success: false, reason: CINEMA_AGENDA_EMPTY_REASON };
    }

    const updated = await this.weeklyAgendaRepository.updateStatus(
      input.agendaId,
      input.cinemaId,
      input.cityId,
      input.status,
    );

    if (!updated) {
      return { success: false, reason: CINEMA_AGENDA_NOT_FOUND_REASON };
    }

    return { success: true, agenda: updated };
  }
}
