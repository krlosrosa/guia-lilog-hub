import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { assertCinemaCityAccess } from '~/modules/cinema-agenda/application/helpers/assert-cinema-city-access';
import {
  CINEMA_AGENDA_REPLACE_NOT_CONFIRMED_REASON,
  CINEMA_AGENDA_WEEK_INVALID_REASON,
  CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
  CINEMA_COLLECTION_RUN_NOT_FOUND_REASON,
  CINEMA_COLLECTION_URL_INVALID_REASON,
  CINEMA_NOT_FOUND_REASON,
  CINEMA_SESSION_OUT_OF_WEEK_REASON,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import { CinemaRepository } from '~/modules/cinema-agenda/domain/cinema-repository.port';
import { isValidTicketUrl, normalizeHttpUrl } from '~/modules/cinema-agenda/domain/cinema-url.util';
import {
  isMondayWeekStart,
  isSessionWithinWeek,
} from '~/modules/cinema-agenda/domain/cinema-week.util';
import { CollectionRunRepository } from '~/modules/cinema-agenda/domain/collection-run-repository.port';
import {
  agendaHasHumanEdits,
  diffFilmFieldSources,
  diffSessionFieldSources,
  mapDraftFilms,
  type SaveAgendaFilmInput,
} from '~/modules/cinema-agenda/domain/field-source-diff.service';
import {
  WeeklyAgendaRepository,
  type ReplaceWeekFilmInput,
  type WeeklyAgendaRecord,
} from '~/modules/cinema-agenda/domain/weekly-agenda-repository.port';
import {
  CityScopePort,
  type DiscoveryActor,
} from '~/modules/discovery/domain/city-scope.port';

export type SaveWeeklyAgendaInput = {
  actor: DiscoveryActor;
  cityId: string;
  cinemaId: string;
  weekStart: string;
  films: SaveAgendaFilmInput[];
  collectionRunId?: string;
  replaceConfirmed?: boolean;
};

export type SaveWeeklyAgendaOutput =
  | { success: true; agenda: WeeklyAgendaRecord }
  | {
      success: false;
      reason:
        | typeof CINEMA_CITY_SCOPE_FORBIDDEN_REASON
        | typeof CINEMA_NOT_FOUND_REASON
        | typeof CINEMA_AGENDA_WEEK_INVALID_REASON
        | typeof CINEMA_SESSION_OUT_OF_WEEK_REASON
        | typeof CINEMA_COLLECTION_RUN_NOT_FOUND_REASON
        | typeof CINEMA_AGENDA_REPLACE_NOT_CONFIRMED_REASON
        | typeof CINEMA_COLLECTION_URL_INVALID_REASON;
    };

@Injectable()
export class SaveWeeklyAgendaUseCase extends AbstractUseCase<
  SaveWeeklyAgendaInput,
  SaveWeeklyAgendaOutput
> {
  constructor(
    private readonly cityScopePort: CityScopePort,
    private readonly cinemaRepository: CinemaRepository,
    private readonly weeklyAgendaRepository: WeeklyAgendaRepository,
    private readonly collectionRunRepository: CollectionRunRepository,
  ) {
    super();
  }

  async execute(input: SaveWeeklyAgendaInput): Promise<SaveWeeklyAgendaOutput> {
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

    const validationError = this.validateFilms(input.films, input.weekStart);
    if (validationError) {
      return validationError;
    }

    const cinema = await this.cinemaRepository.findById(
      input.cinemaId,
      input.cityId,
    );
    if (!cinema) {
      return { success: false, reason: CINEMA_NOT_FOUND_REASON };
    }

    let draftFilms: ReturnType<typeof mapDraftFilms> = [];
    if (input.collectionRunId) {
      const run = await this.collectionRunRepository.findById(
        input.collectionRunId,
        input.cityId,
      );

      if (!run || run.cinemaId !== input.cinemaId) {
        return {
          success: false,
          reason: CINEMA_COLLECTION_RUN_NOT_FOUND_REASON,
        };
      }

      draftFilms = mapDraftFilms(run.payload);
    }

    const existingAgenda =
      await this.weeklyAgendaRepository.findByCinemaAndWeek(
        input.cinemaId,
        input.cityId,
        input.weekStart,
      );

    if (
      input.collectionRunId &&
      existingAgenda &&
      agendaHasHumanEdits(existingAgenda) &&
      !input.replaceConfirmed
    ) {
      return {
        success: false,
        reason: CINEMA_AGENDA_REPLACE_NOT_CONFIRMED_REASON,
      };
    }

    const manualOnly = !input.collectionRunId;
    const replaceFilms = this.buildReplaceFilms(
      input.films,
      draftFilms,
      manualOnly,
    );

    const agenda =
      existingAgenda ??
      (await this.weeklyAgendaRepository.createForWeek(
        input.cinemaId,
        input.cityId,
        input.weekStart,
      ));

    const savedAgenda = await this.weeklyAgendaRepository.replaceWeekContent(
      agenda.id,
      input.cinemaId,
      input.cityId,
      replaceFilms,
    );

    if (savedAgenda.status === 'FINALIZED') {
      await this.weeklyAgendaRepository.updateStatus(
        savedAgenda.id,
        input.cinemaId,
        input.cityId,
        'DRAFT',
      );
      savedAgenda.status = 'DRAFT';
    }

    return { success: true, agenda: savedAgenda };
  }

  private validateFilms(
    films: SaveAgendaFilmInput[],
    weekStart: string,
  ): SaveWeeklyAgendaOutput | null {
    for (const film of films) {
      if (film.ticketUrl && !isValidTicketUrl(film.ticketUrl)) {
        return { success: false, reason: CINEMA_COLLECTION_URL_INVALID_REASON };
      }

      if (
        film.durationMinutes !== null &&
        film.durationMinutes !== undefined &&
        (!Number.isInteger(film.durationMinutes) || film.durationMinutes < 0)
      ) {
        return { success: false, reason: CINEMA_SESSION_OUT_OF_WEEK_REASON };
      }

      for (const session of film.sessions) {
        if (!isSessionWithinWeek(session.sessionDate, weekStart)) {
          return { success: false, reason: CINEMA_SESSION_OUT_OF_WEEK_REASON };
        }

        for (const price of [session.priceFullCents, session.priceHalfCents]) {
          if (
            price !== null &&
            price !== undefined &&
            (!Number.isInteger(price) || price < 0)
          ) {
            return {
              success: false,
              reason: CINEMA_SESSION_OUT_OF_WEEK_REASON,
            };
          }
        }
      }
    }

    return null;
  }

  private buildReplaceFilms(
    films: SaveAgendaFilmInput[],
    draftFilms: ReturnType<typeof mapDraftFilms>,
    manualOnly: boolean,
  ): ReplaceWeekFilmInput[] {
    return films.map((film, filmIndex) => {
      const draftFilm = draftFilms[filmIndex];
      const fieldSources = diffFilmFieldSources(film, draftFilm, manualOnly);

      return {
        title: film.title,
        synopsis: film.synopsis,
        durationMinutes: film.durationMinutes,
        ageRating: film.ageRating,
        ticketUrl: film.ticketUrl ? normalizeHttpUrl(film.ticketUrl) : null,
        posterKey: film.posterKey,
        posterSourceUrl: film.posterSourceUrl
          ? normalizeHttpUrl(film.posterSourceUrl)
          : null,
        sortOrder: filmIndex,
        fieldSources,
        sessions: film.sessions.map((session, sessionIndex) => ({
          sessionDate: session.sessionDate,
          startTime: session.startTime,
          room: session.room,
          format: session.format,
          priceFullCents: session.priceFullCents,
          priceHalfCents: session.priceHalfCents,
          fieldSources: diffSessionFieldSources(
            session,
            draftFilm?.sessions[sessionIndex],
            manualOnly,
          ),
        })),
      };
    });
  }
}
