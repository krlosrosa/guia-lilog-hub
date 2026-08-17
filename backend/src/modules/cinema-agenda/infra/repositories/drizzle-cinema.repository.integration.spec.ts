import { randomUUID } from 'node:crypto';

import { ConflictException } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { and, eq, isNull, sql } from 'drizzle-orm';


import { envValidationSchema } from '~/core/config/env.validation';
import { DatabaseModule } from '~/core/database/database.module';
import { DrizzleService } from '~/core/database/drizzle.service';
import {
  agendaFilms,
  agendaSessions,
  cinemas,
  weeklyAgendas,
} from '~/core/database/schema/cinema.schema';
import { cities } from '~/core/database/schema/cities.schema';
import { DrizzleCinemaRepository } from '~/modules/cinema-agenda/infra/repositories/drizzle-cinema.repository';
import { DrizzleWeeklyAgendaRepository } from '~/modules/cinema-agenda/infra/repositories/drizzle-weekly-agenda.repository';

const enabled = process.env.CINEMA_AGENDA_IT === '1';

(enabled ? describe : describe.skip)(
  'DrizzleCinemaRepository integration',
  () => {
    let drizzleService: DrizzleService;
    let cinemaRepository: DrizzleCinemaRepository;
    let weeklyAgendaRepository: DrizzleWeeklyAgendaRepository;
    let cityId: string;
    let otherCityId: string;
    let cinemaId: string;
    let agendaId: string;
    const weekStart = '2026-08-10';
    const weekEnd = '2026-08-16';
    const testSuffix = randomUUID().slice(0, 8);

    beforeAll(async () => {
      const moduleRef = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            isGlobal: true,
            ignoreEnvFile: true,
            validationSchema: envValidationSchema,
          }),
          DatabaseModule,
        ],
        providers: [DrizzleCinemaRepository, DrizzleWeeklyAgendaRepository],
      }).compile();

      drizzleService = moduleRef.get(DrizzleService);
      cinemaRepository = moduleRef.get(DrizzleCinemaRepository);
      weeklyAgendaRepository = moduleRef.get(DrizzleWeeklyAgendaRepository);
      await drizzleService.onModuleInit();

      const [city] = await drizzleService.db
        .insert(cities)
        .values({
          name: `Cinema IT City ${testSuffix}`,
          stateCode: 'SP',
          slug: `cinema-it-${testSuffix}`,
        })
        .returning({ id: cities.id });

      const [otherCity] = await drizzleService.db
        .insert(cities)
        .values({
          name: `Cinema IT Other ${testSuffix}`,
          stateCode: 'SP',
          slug: `cinema-it-other-${testSuffix}`,
        })
        .returning({ id: cities.id });

      cityId = city.id;
      otherCityId = otherCity.id;

      const cinema = await cinemaRepository.create({
        cityId,
        name: `Cine Integration ${testSuffix}`,
        addressLine: 'Rua Teste, 100',
      });
      cinemaId = cinema.id;

      const [agenda] = await drizzleService.db
        .insert(weeklyAgendas)
        .values({
          cinemaId,
          weekStart,
          weekEnd,
        })
        .returning({ id: weeklyAgendas.id });

      agendaId = agenda.id;
    });

    afterAll(async () => {
      if (!drizzleService) {
        return;
      }

      await drizzleService.db.execute(sql`
        DELETE FROM cinema.agenda_sessions
        WHERE film_id IN (
          SELECT id FROM cinema.agenda_films WHERE agenda_id = ${agendaId}
        )
      `);
      await drizzleService.db
        .delete(agendaFilms)
        .where(eq(agendaFilms.agendaId, agendaId));
      await drizzleService.db
        .delete(weeklyAgendas)
        .where(eq(weeklyAgendas.id, agendaId));
      await drizzleService.db.delete(cinemas).where(eq(cinemas.cityId, cityId));
      await drizzleService.db
        .delete(cities)
        .where(eq(cities.id, cityId));
      await drizzleService.db
        .delete(cities)
        .where(eq(cities.id, otherCityId));
    });

    it('rejects duplicate cinema names in the same city (case insensitive)', async () => {
      await expect(
        cinemaRepository.create({
          cityId,
          name: `cine integration ${testSuffix}`,
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('does not return cinema from another city on findById', async () => {
      const found = await cinemaRepository.findById(cinemaId, otherCityId);
      expect(found).toBeNull();
    });

    it('replaceWeekContent keeps a single active film/session set after two saves', async () => {
      await weeklyAgendaRepository.replaceWeekContent(
        agendaId,
        cinemaId,
        cityId,
        [
          {
            title: 'Filme A',
            sortOrder: 0,
            fieldSources: { title: 'AI' },
            sessions: [
              {
                sessionDate: '2026-08-11',
                startTime: '19:30:00',
                fieldSources: { startTime: 'AI' },
              },
            ],
          },
        ],
      );

      await weeklyAgendaRepository.replaceWeekContent(
        agendaId,
        cinemaId,
        cityId,
        [
          {
            title: 'Filme B',
            sortOrder: 0,
            fieldSources: { title: 'HUMAN' },
            sessions: [
              {
                sessionDate: '2026-08-12',
                startTime: '20:00:00',
                fieldSources: { startTime: 'HUMAN' },
              },
              {
                sessionDate: '2026-08-13',
                startTime: '22:00:00',
                fieldSources: { startTime: 'HUMAN' },
              },
            ],
          },
        ],
      );

      const aggregate = await weeklyAgendaRepository.findByCinemaAndWeek(
        cinemaId,
        cityId,
        weekStart,
      );

      expect(aggregate?.films).toHaveLength(1);
      expect(aggregate?.films[0]?.title).toBe('Filme B');
      expect(aggregate?.films[0]?.sessions).toHaveLength(2);

      const activeFilmCount = await drizzleService.db
        .select({ count: sql<number>`count(*)::int` })
        .from(agendaFilms)
        .where(
          and(eq(agendaFilms.agendaId, agendaId), isNull(agendaFilms.deletedAt)),
        );

      const activeSessionCount = await drizzleService.db
        .select({ count: sql<number>`count(*)::int` })
        .from(agendaSessions)
        .innerJoin(agendaFilms, eq(agendaSessions.filmId, agendaFilms.id))
        .where(
          and(
            eq(agendaFilms.agendaId, agendaId),
            isNull(agendaFilms.deletedAt),
            isNull(agendaSessions.deletedAt),
          ),
        );

      const softDeletedFilmCount = await drizzleService.db
        .select({ count: sql<number>`count(*)::int` })
        .from(agendaFilms)
        .where(
          sql`${agendaFilms.agendaId} = ${agendaId} AND ${agendaFilms.deletedAt} IS NOT NULL`,
        );

      expect(activeFilmCount[0]?.count).toBe(1);
      expect(activeSessionCount[0]?.count).toBe(2);
      expect(softDeletedFilmCount[0]?.count).toBe(1);
    });

    it('does not return agenda when cinema belongs to another city', async () => {
      const found = await weeklyAgendaRepository.findByCinemaAndWeek(
        cinemaId,
        otherCityId,
        weekStart,
      );

      expect(found).toBeNull();
    });
  },
);
