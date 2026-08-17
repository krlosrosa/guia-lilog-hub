import { Injectable } from '@nestjs/common';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';

import { DrizzleService } from '~/core/database/drizzle.service';
import { handleDbError } from '~/core/database/handle-db-error';
import {
  agendaFilms,
  agendaSessions,
  cinemas,
  weeklyAgendas,
} from '~/core/database/schema/cinema.schema';
import { weekEndFromStart } from '~/modules/cinema-agenda/domain/cinema-week.util';
import { fieldSourcesMapSchema } from '~/modules/cinema-agenda/domain/field-source';
import {
  WeeklyAgendaRepository,
  type AgendaFilmRecord,
  type AgendaSessionRecord,
  type FieldSourcesMap,
  type ReplaceWeekFilmInput,
  type WeeklyAgendaRecord,
  type WeeklyAgendaStatus,
} from '~/modules/cinema-agenda/domain/weekly-agenda-repository.port';

const fieldSourcesSchema = fieldSourcesMapSchema;

function parseFieldSources(value: unknown): FieldSourcesMap {
  const parsed = fieldSourcesSchema.safeParse(value);
  return parsed.success ? parsed.data : {};
}

@Injectable()
export class DrizzleWeeklyAgendaRepository extends WeeklyAgendaRepository {
  constructor(private readonly drizzleService: DrizzleService) {
    super();
  }

  async findById(
    agendaId: string,
    cinemaId: string,
    cityId: string,
  ): Promise<WeeklyAgendaRecord | null> {
    return this.findScopedAgendaById(agendaId, cinemaId, cityId);
  }

  async findByCinemaAndWeek(
    cinemaId: string,
    cityId: string,
    weekStart: string,
  ): Promise<WeeklyAgendaRecord | null> {
    const agendaRows = await this.drizzleService.db
      .select({ agenda: weeklyAgendas })
      .from(weeklyAgendas)
      .innerJoin(cinemas, eq(weeklyAgendas.cinemaId, cinemas.id))
      .where(
        and(
          eq(weeklyAgendas.cinemaId, cinemaId),
          eq(cinemas.cityId, cityId),
          eq(weeklyAgendas.weekStart, weekStart),
          isNull(weeklyAgendas.deletedAt),
          isNull(cinemas.deletedAt),
        ),
      )
      .limit(1);

    const agendaRow = agendaRows[0]?.agenda;
    if (!agendaRow) {
      return null;
    }

    const films = await this.loadFilmsWithSessions(agendaRow.id);

    return {
      id: agendaRow.id,
      cinemaId: agendaRow.cinemaId,
      weekStart: agendaRow.weekStart,
      weekEnd: agendaRow.weekEnd,
      status: agendaRow.status,
      films,
    };
  }

  async createForWeek(
    cinemaId: string,
    cityId: string,
    weekStart: string,
  ): Promise<WeeklyAgendaRecord> {
    try {
      const scopedCinema = await this.drizzleService.db
        .select({ id: cinemas.id })
        .from(cinemas)
        .where(
          and(
            eq(cinemas.id, cinemaId),
            eq(cinemas.cityId, cityId),
            isNull(cinemas.deletedAt),
          ),
        )
        .limit(1);

      if (!scopedCinema[0]) {
        throw new Error('CINEMA_NOT_FOUND');
      }

      const [row] = await this.drizzleService.db
        .insert(weeklyAgendas)
        .values({
          cinemaId,
          weekStart,
          weekEnd: weekEndFromStart(weekStart),
          status: 'DRAFT',
        })
        .returning();

      return {
        id: row.id,
        cinemaId: row.cinemaId,
        weekStart: row.weekStart,
        weekEnd: row.weekEnd,
        status: row.status,
        films: [],
      };
    } catch (error) {
      if (error instanceof Error && error.message === 'CINEMA_NOT_FOUND') {
        throw error;
      }

      handleDbError(error);
    }
  }

  async replaceWeekContent(
    agendaId: string,
    cinemaId: string,
    cityId: string,
    films: ReplaceWeekFilmInput[],
  ): Promise<WeeklyAgendaRecord> {
    try {
      await this.drizzleService.db.transaction(async (tx) => {
        const scopedAgenda = await tx
          .select({ id: weeklyAgendas.id })
          .from(weeklyAgendas)
          .innerJoin(cinemas, eq(weeklyAgendas.cinemaId, cinemas.id))
          .where(
            and(
              eq(weeklyAgendas.id, agendaId),
              eq(weeklyAgendas.cinemaId, cinemaId),
              eq(cinemas.cityId, cityId),
              isNull(weeklyAgendas.deletedAt),
              isNull(cinemas.deletedAt),
            ),
          )
          .limit(1);

        if (!scopedAgenda[0]) {
          throw new Error('WEEKLY_AGENDA_NOT_FOUND');
        }

        const existingFilms = await tx
          .select({ id: agendaFilms.id })
          .from(agendaFilms)
          .where(
            and(
              eq(agendaFilms.agendaId, agendaId),
              isNull(agendaFilms.deletedAt),
            ),
          );

        const existingFilmIds = existingFilms.map((film) => film.id);
        const now = new Date();

        if (existingFilmIds.length > 0) {
          await tx
            .update(agendaSessions)
            .set({ deletedAt: now, updatedAt: now })
            .where(
              and(
                inArray(agendaSessions.filmId, existingFilmIds),
                isNull(agendaSessions.deletedAt),
              ),
            );

          await tx
            .update(agendaFilms)
            .set({ deletedAt: now, updatedAt: now })
            .where(
              and(
                eq(agendaFilms.agendaId, agendaId),
                isNull(agendaFilms.deletedAt),
              ),
            );
        }

        for (const film of films) {
          const [insertedFilm] = await tx
            .insert(agendaFilms)
            .values({
              agendaId,
              title: film.title,
              synopsis: film.synopsis ?? null,
              durationMinutes: film.durationMinutes ?? null,
              ageRating: film.ageRating ?? null,
              ticketUrl: film.ticketUrl ?? null,
              posterKey: film.posterKey ?? null,
              posterSourceUrl: film.posterSourceUrl ?? null,
              sortOrder: film.sortOrder,
              fieldSources: film.fieldSources,
            })
            .returning({ id: agendaFilms.id });

          if (film.sessions.length > 0) {
            await tx.insert(agendaSessions).values(
              film.sessions.map((session) => ({
                filmId: insertedFilm.id,
                sessionDate: session.sessionDate,
                startTime: session.startTime,
                room: session.room ?? null,
                format: session.format ?? null,
                priceFullCents: session.priceFullCents ?? null,
                priceHalfCents: session.priceHalfCents ?? null,
                fieldSources: session.fieldSources,
              })),
            );
          }
        }

        await tx
          .update(weeklyAgendas)
          .set({ updatedAt: now })
          .where(eq(weeklyAgendas.id, agendaId));
      });
    } catch (error) {
      if (error instanceof Error && error.message === 'WEEKLY_AGENDA_NOT_FOUND') {
        throw error;
      }

      handleDbError(error);
    }

    const agenda = await this.findScopedAgendaById(agendaId, cinemaId, cityId);
    if (!agenda) {
      throw new Error('WEEKLY_AGENDA_NOT_FOUND');
    }

    return agenda;
  }

  async updateStatus(
    agendaId: string,
    cinemaId: string,
    cityId: string,
    status: WeeklyAgendaStatus,
  ): Promise<WeeklyAgendaRecord | null> {
    try {
      const scopedAgenda = await this.drizzleService.db
        .select({ id: weeklyAgendas.id })
        .from(weeklyAgendas)
        .innerJoin(cinemas, eq(weeklyAgendas.cinemaId, cinemas.id))
        .where(
          and(
            eq(weeklyAgendas.id, agendaId),
            eq(weeklyAgendas.cinemaId, cinemaId),
            eq(cinemas.cityId, cityId),
            isNull(weeklyAgendas.deletedAt),
            isNull(cinemas.deletedAt),
          ),
        )
        .limit(1);

      if (!scopedAgenda[0]) {
        return null;
      }

      await this.drizzleService.db
        .update(weeklyAgendas)
        .set({ status, updatedAt: new Date() })
        .where(
          and(
            eq(weeklyAgendas.id, agendaId),
            eq(weeklyAgendas.cinemaId, cinemaId),
            isNull(weeklyAgendas.deletedAt),
          ),
        );
    } catch (error) {
      handleDbError(error);
    }

    return this.findScopedAgendaById(agendaId, cinemaId, cityId);
  }

  private async findScopedAgendaById(
    agendaId: string,
    cinemaId: string,
    cityId: string,
  ): Promise<WeeklyAgendaRecord | null> {
    const agendaRows = await this.drizzleService.db
      .select({ agenda: weeklyAgendas })
      .from(weeklyAgendas)
      .innerJoin(cinemas, eq(weeklyAgendas.cinemaId, cinemas.id))
      .where(
        and(
          eq(weeklyAgendas.id, agendaId),
          eq(weeklyAgendas.cinemaId, cinemaId),
          eq(cinemas.cityId, cityId),
          isNull(weeklyAgendas.deletedAt),
          isNull(cinemas.deletedAt),
        ),
      )
      .limit(1);

    const agendaRow = agendaRows[0]?.agenda;
    if (!agendaRow) {
      return null;
    }

    const films = await this.loadFilmsWithSessions(agendaRow.id);

    return {
      id: agendaRow.id,
      cinemaId: agendaRow.cinemaId,
      weekStart: agendaRow.weekStart,
      weekEnd: agendaRow.weekEnd,
      status: agendaRow.status,
      films,
    };
  }

  private async loadFilmsWithSessions(
    agendaId: string,
  ): Promise<AgendaFilmRecord[]> {
    const filmRows = await this.drizzleService.db
      .select()
      .from(agendaFilms)
      .where(
        and(eq(agendaFilms.agendaId, agendaId), isNull(agendaFilms.deletedAt)),
      )
      .orderBy(asc(agendaFilms.sortOrder), asc(agendaFilms.createdAt));

    if (filmRows.length === 0) {
      return [];
    }

    const filmIds = filmRows.map((film) => film.id);
    const sessionRows = await this.drizzleService.db
      .select()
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

    const sessionsByFilmId = new Map<string, AgendaSessionRecord[]>();

    for (const session of sessionRows) {
      const mappedSession: AgendaSessionRecord = {
        id: session.id,
        filmId: session.filmId,
        sessionDate: session.sessionDate,
        startTime: session.startTime,
        room: session.room,
        format: session.format,
        priceFullCents: session.priceFullCents,
        priceHalfCents: session.priceHalfCents,
        fieldSources: parseFieldSources(session.fieldSources),
      };

      const bucket = sessionsByFilmId.get(session.filmId) ?? [];
      bucket.push(mappedSession);
      sessionsByFilmId.set(session.filmId, bucket);
    }

    return filmRows.map((film) => ({
      id: film.id,
      agendaId: film.agendaId,
      title: film.title,
      synopsis: film.synopsis,
      durationMinutes: film.durationMinutes,
      ageRating: film.ageRating,
      ticketUrl: film.ticketUrl,
      posterKey: film.posterKey,
      posterSourceUrl: film.posterSourceUrl,
      sortOrder: film.sortOrder,
      fieldSources: parseFieldSources(film.fieldSources),
      sessions: sessionsByFilmId.get(film.id) ?? [],
    }));
  }
}
