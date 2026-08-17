import { Injectable } from '@nestjs/common';
import { and, asc, eq, gte, inArray, isNull } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { handleDbError } from '~/core/database/handle-db-error';
import {
  agendaFilms,
  agendaSessions,
  cinemas,
  weeklyAgendas,
} from '~/core/database/schema/cinema.schema';
import { establishments } from '~/core/database/schema/establishments.schema';
import {
  PublicCinemaReadRepository,
  type PublicCinemaWeekQuery,
  type PublicCinemaWithAgenda,
  type PublicFilmRow,
  type PublicSessionRow,
} from '~/modules/cinema-agenda/domain/public-cinema-read-repository.port';

@Injectable()
export class DrizzlePublicCinemaReadRepository extends PublicCinemaReadRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findFinalizedWeek(
    query: PublicCinemaWeekQuery,
  ): Promise<PublicCinemaWithAgenda[]> {
    try {
      const agendaRows = await this.drizzleService.db
        .select({
          agendaId: weeklyAgendas.id,
          cinemaId: cinemas.id,
          cinemaName: cinemas.name,
          addressLine: cinemas.addressLine,
          establishmentSlug: establishments.slug,
        })
        .from(weeklyAgendas)
        .innerJoin(cinemas, eq(weeklyAgendas.cinemaId, cinemas.id))
        .leftJoin(
          establishments,
          and(
            eq(cinemas.establishmentId, establishments.id),
            isNull(establishments.deletedAt),
          ),
        )
        .where(
          and(
            eq(cinemas.cityId, query.cityId),
            eq(weeklyAgendas.weekStart, query.weekStart),
            eq(weeklyAgendas.status, 'FINALIZED'),
            isNull(weeklyAgendas.deletedAt),
            isNull(cinemas.deletedAt),
          ),
        )
        .orderBy(asc(cinemas.name));

      if (agendaRows.length === 0) {
        return [];
      }

      const agendaIds = agendaRows.map((row) => row.agendaId);
      const filmsByAgendaId = await this.loadPublicFilmsByAgendaIds(agendaIds);

      return agendaRows.map((row) => ({
        id: row.cinemaId,
        name: row.cinemaName,
        addressLine: row.addressLine,
        establishmentSlug: row.establishmentSlug,
        films: filmsByAgendaId.get(row.agendaId) ?? [],
      }));
    } catch (error) {
      handleDbError(error);
    }
  }

  async listNavigableWeeks(
    cityId: string,
    fromWeekStart: string,
  ): Promise<string[]> {
    try {
      const rows = await this.drizzleService.db
        .selectDistinct({ weekStart: weeklyAgendas.weekStart })
        .from(weeklyAgendas)
        .innerJoin(cinemas, eq(weeklyAgendas.cinemaId, cinemas.id))
        .where(
          and(
            eq(cinemas.cityId, cityId),
            eq(weeklyAgendas.status, 'FINALIZED'),
            gte(weeklyAgendas.weekStart, fromWeekStart),
            isNull(weeklyAgendas.deletedAt),
            isNull(cinemas.deletedAt),
          ),
        )
        .orderBy(asc(weeklyAgendas.weekStart));

      return rows.map((row) => row.weekStart);
    } catch (error) {
      handleDbError(error);
    }
  }

  private async loadPublicFilmsByAgendaIds(
    agendaIds: string[],
  ): Promise<Map<string, PublicFilmRow[]>> {
    const filmRows = await this.drizzleService.db
      .select({
        id: agendaFilms.id,
        agendaId: agendaFilms.agendaId,
        title: agendaFilms.title,
        synopsis: agendaFilms.synopsis,
        durationMinutes: agendaFilms.durationMinutes,
        ageRating: agendaFilms.ageRating,
        ticketUrl: agendaFilms.ticketUrl,
        posterKey: agendaFilms.posterKey,
        sortOrder: agendaFilms.sortOrder,
      })
      .from(agendaFilms)
      .where(
        and(
          inArray(agendaFilms.agendaId, agendaIds),
          isNull(agendaFilms.deletedAt),
        ),
      )
      .orderBy(asc(agendaFilms.sortOrder), asc(agendaFilms.createdAt));

    if (filmRows.length === 0) {
      return new Map();
    }

    const filmIds = filmRows.map((film) => film.id);
    const sessionRows = await this.drizzleService.db
      .select({
        filmId: agendaSessions.filmId,
        sessionDate: agendaSessions.sessionDate,
        startTime: agendaSessions.startTime,
        room: agendaSessions.room,
        format: agendaSessions.format,
        priceFullCents: agendaSessions.priceFullCents,
        priceHalfCents: agendaSessions.priceHalfCents,
      })
      .from(agendaSessions)
      .where(
        and(
          inArray(agendaSessions.filmId, filmIds),
          isNull(agendaSessions.deletedAt),
        ),
      )
      .orderBy(
        asc(agendaSessions.sessionDate),
        asc(agendaSessions.startTime),
        asc(agendaSessions.createdAt),
      );

    const sessionsByFilmId = new Map<string, PublicSessionRow[]>();
    for (const session of sessionRows) {
      const bucket = sessionsByFilmId.get(session.filmId) ?? [];
      bucket.push({
        sessionDate: session.sessionDate,
        startTime: session.startTime,
        room: session.room,
        format: session.format,
        priceFullCents: session.priceFullCents,
        priceHalfCents: session.priceHalfCents,
      });
      sessionsByFilmId.set(session.filmId, bucket);
    }

    const filmsByAgendaId = new Map<string, PublicFilmRow[]>();
    for (const film of filmRows) {
      const mappedFilm: PublicFilmRow = {
        id: film.id,
        title: film.title,
        synopsis: film.synopsis,
        durationMinutes: film.durationMinutes,
        ageRating: film.ageRating,
        ticketUrl: film.ticketUrl,
        posterKey: film.posterKey,
        sortOrder: film.sortOrder,
        sessions: sessionsByFilmId.get(film.id) ?? [],
      };

      const bucket = filmsByAgendaId.get(film.agendaId) ?? [];
      bucket.push(mappedFilm);
      filmsByAgendaId.set(film.agendaId, bucket);
    }

    return filmsByAgendaId;
  }
}
