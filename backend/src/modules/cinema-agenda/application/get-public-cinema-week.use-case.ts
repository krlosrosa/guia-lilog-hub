import { Injectable } from '@nestjs/common';

import { AbstractUseCase } from '~/common/abstract.use-case';
import { CINEMA_AGENDA_WEEK_INVALID_REASON } from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import {
  currentWeekStartUtc,
  isMondayWeekStart,
  weekEndFromStart,
} from '~/modules/cinema-agenda/domain/cinema-week.util';
import { PublicCinemaReadRepository } from '~/modules/cinema-agenda/domain/public-cinema-read-repository.port';
import type {
  PublicCinemaDto,
  PublicCinemaWeekSnapshotDto,
  PublicFilmDto,
} from '~/modules/cinema-agenda/infra/cinema-public.dto';
import { CitiesFacade } from '~/modules/cities/application/facades/cities.facade';
import { CITY_NOT_FOUND_REASON } from '~/modules/cities/domain/city-reason-codes';
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';

export type GetPublicCinemaWeekInput = {
  citySlug: string;
  weekStart?: string;
};

export type GetPublicCinemaWeekOutput =
  | { success: true; snapshot: PublicCinemaWeekSnapshotDto }
  | {
      success: false;
      reason:
        | typeof CITY_NOT_FOUND_REASON
        | typeof CINEMA_AGENDA_WEEK_INVALID_REASON;
    };

@Injectable()
export class GetPublicCinemaWeekUseCase extends AbstractUseCase<
  GetPublicCinemaWeekInput,
  GetPublicCinemaWeekOutput
> {
  constructor(
    private readonly citiesFacade: CitiesFacade,
    private readonly publicCinemaReadRepository: PublicCinemaReadRepository,
    private readonly mediaStorage: MediaStoragePort,
  ) {
    super();
  }

  async execute(
    input: GetPublicCinemaWeekInput,
  ): Promise<GetPublicCinemaWeekOutput> {
    const city = await this.citiesFacade.findActiveBySlug(input.citySlug);
    if (!city) {
      return { success: false, reason: CITY_NOT_FOUND_REASON };
    }

    const currentWeekStart = currentWeekStartUtc();
    const weekStart = input.weekStart ?? currentWeekStart;

    if (!isMondayWeekStart(weekStart)) {
      return { success: false, reason: CINEMA_AGENDA_WEEK_INVALID_REASON };
    }

    const [cinemas, navigableWeeks] = await Promise.all([
      this.publicCinemaReadRepository.findFinalizedWeek({
        cityId: city.cityId,
        weekStart,
      }),
      this.publicCinemaReadRepository.listNavigableWeeks(
        city.cityId,
        currentWeekStart,
      ),
    ]);

    const snapshot: PublicCinemaWeekSnapshotDto = {
      city: { slug: city.slug, name: city.name },
      weekStart,
      weekEnd: weekEndFromStart(weekStart),
      navigableWeeks,
      cinemas: cinemas.map((cinema) => this.toPublicCinema(cinema)),
    };

    return { success: true, snapshot };
  }

  private toPublicCinema(
    cinema: Awaited<
      ReturnType<PublicCinemaReadRepository['findFinalizedWeek']>
    >[number],
  ): PublicCinemaDto {
    return {
      id: cinema.id,
      name: cinema.name,
      addressLine: cinema.addressLine,
      establishmentSlug: cinema.establishmentSlug,
      films: cinema.films.map((film) => this.toPublicFilm(film)),
    };
  }

  private toPublicFilm(
    film: Awaited<
      ReturnType<PublicCinemaReadRepository['findFinalizedWeek']>
    >[number]['films'][number],
  ): PublicFilmDto {
    return {
      id: film.id,
      title: film.title,
      synopsis: film.synopsis,
      durationMinutes: film.durationMinutes,
      ageRating: film.ageRating,
      ticketUrl: film.ticketUrl,
      posterUrl: this.mediaStorage.getPublicUrl(film.posterKey),
      sessions: film.sessions.map((session) => ({
        sessionDate: session.sessionDate,
        startTime: session.startTime,
        room: session.room,
        format: session.format,
        priceFullCents: session.priceFullCents,
        priceHalfCents: session.priceHalfCents,
      })),
    };
  }
}
