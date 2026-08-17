import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';

import { AppModule } from '~/app.module';
import { DrizzleService } from '~/core/database/drizzle.service';
import { LoginLockService } from '~/infra/redis/login-lock.service';
import { PasswordHasher } from '~/modules/auth/application/password-hasher.port';
import { UserRepository } from '~/modules/auth/domain/user-repository.port';
import { User } from '~/modules/auth/domain/user.entity';
import {
  getCurrentPeriodYm,
} from '~/modules/cinema-agenda/application/services/cinema-collection-quota.service';
import {
  CINEMA_AGENDA_REPLACE_NOT_CONFIRMED_REASON,
  CINEMA_CITY_SCOPE_FORBIDDEN_REASON,
  CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON,
  CINEMA_PROGRAMMING_URL_INVALID_REASON,
} from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import { CinemaProgrammingExtractorPort } from '~/modules/cinema-agenda/domain/cinema-programming-extractor.port';
import {
  CinemaRepository,
  type CinemaRecord,
  type CreateCinemaInput,
} from '~/modules/cinema-agenda/domain/cinema-repository.port';
import { CollectionQuotaRepository } from '~/modules/cinema-agenda/domain/collection-quota-repository.port';
import {
  CollectionRunRepository,
  type CollectionRunCounts,
  type CollectionRunRecord,
  type CreateCollectionRunInput,
} from '~/modules/cinema-agenda/domain/collection-run-repository.port';
import { SafeHtmlFetcherPort } from '~/modules/cinema-agenda/domain/safe-html-fetcher.port';
import { ExtractionTemplateRepository } from '~/modules/cinema-agenda/domain/extraction/extraction-template-repository.port';
import { ExtractionTemplateInductionService } from '~/modules/cinema-agenda/domain/extraction/extraction-template-induction.service';
import { InMemoryExtractionTemplateRepository } from '~/testing/in-memory-extraction-template.repository';
import {
  WeeklyAgendaRepository,
  type ReplaceWeekFilmInput,
  type WeeklyAgendaRecord,
  type WeeklyAgendaStatus,
} from '~/modules/cinema-agenda/domain/weekly-agenda-repository.port';
import { weekEndFromStart } from '~/modules/cinema-agenda/domain/cinema-week.util';
import { FranchiseeRepository } from '~/modules/franchisees/domain/franchisee-repository.port';
import { Franchisee } from '~/modules/franchisees/domain/franchisee.entity';
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';

const FRANCHISEE_USER_ID = '22222222-2222-4222-8222-222222222222';
const FRANCHISEE_ID = '33333333-3333-4333-8333-333333333333';
const OTHER_FRANCHISEE_USER_ID = '44444444-4444-4444-8444-444444444444';
const CITY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER_CITY_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const WEEK_START = '2026-08-10';
const ADOROCINEMA_PROGRAMMING_URL =
  'https://www.adorocinema.com/programacao/cinema-F0889/';

const adorocinemaShowtimesFixture = JSON.parse(
  readFileSync(
    join(
      process.cwd(),
      'src/modules/cinema-agenda/infra/extraction/site-adapters/fixtures/sample-showtimes-F0889-2026-08-16.json',
    ),
    'utf8',
  ),
) as Record<string, unknown>;

function registerCinemaPayload(name: string) {
  return {
    cityId: CITY_ID,
    name,
    programmingUrl: ADOROCINEMA_PROGRAMMING_URL,
  };
}

class InMemoryCinemaRepository extends CinemaRepository {
  private readonly cinemas = new Map<string, CinemaRecord>();

  async create(input: CreateCinemaInput): Promise<CinemaRecord> {
    const existing = await this.findByCityAndName(input.cityId, input.name);
    if (existing) {
      throw new Error('duplicate');
    }

    const now = new Date();
    const cinema: CinemaRecord = {
      id: randomUUID(),
      cityId: input.cityId,
      establishmentId: input.establishmentId ?? null,
      name: input.name,
      addressLine: input.addressLine ?? null,
      programmingUrl: input.programmingUrl ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.cinemas.set(cinema.id, cinema);
    return cinema;
  }

  async findById(id: string, cityId: string): Promise<CinemaRecord | null> {
    const cinema = this.cinemas.get(id);
    return cinema && cinema.cityId === cityId ? cinema : null;
  }

  async findByCityAndName(
    cityId: string,
    name: string,
  ): Promise<CinemaRecord | null> {
    for (const cinema of this.cinemas.values()) {
      if (cinema.cityId === cityId && cinema.name === name) {
        return cinema;
      }
    }
    return null;
  }

  async listByCity(cityId: string): Promise<CinemaRecord[]> {
    return [...this.cinemas.values()].filter((cinema) => cinema.cityId === cityId);
  }
}

class InMemoryCollectionRunRepository extends CollectionRunRepository {
  private readonly runs = new Map<string, CollectionRunRecord>();

  async create(input: CreateCollectionRunInput): Promise<CollectionRunRecord> {
    const now = new Date();
    const run: CollectionRunRecord = {
      id: randomUUID(),
      cinemaId: input.cinemaId,
      weekStart: input.weekStart,
      sourceUrl: input.sourceUrl,
      status: 'PENDING',
      failureReason: null,
      filmsCount: null,
      sessionsCount: null,
      extractionLayer: null,
      templateVersion: null,
      forceAi: input.forceAi ?? false,
      payload: null,
      startedAt: null,
      finishedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.runs.set(run.id, run);
    return run;
  }

  async findByIdForWorker(id: string): Promise<CollectionRunRecord | null> {
    return this.runs.get(id) ?? null;
  }

  async findById(
    id: string,
    cityId: string,
  ): Promise<CollectionRunRecord | null> {
    const run = this.runs.get(id);
    if (!run) {
      return null;
    }

    const cinemaRepo = cinemaRepositoryRef;
    const cinema = await cinemaRepo.findById(run.cinemaId, cityId);
    return cinema ? run : null;
  }

  async findLatestByCinema(
    cinemaId: string,
    cityId: string,
  ): Promise<CollectionRunRecord | null> {
    const cinema = await cinemaRepositoryRef.findById(cinemaId, cityId);
    if (!cinema) {
      return null;
    }

    const runs = [...this.runs.values()]
      .filter((run) => run.cinemaId === cinemaId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return runs[0] ?? null;
  }

  async markRunning(
    id: string,
    cinemaId: string,
  ): Promise<CollectionRunRecord | null> {
    const run = this.runs.get(id);
    if (!run || run.cinemaId !== cinemaId) {
      return null;
    }

    const now = new Date();
    const updated = {
      ...run,
      status: 'RUNNING' as const,
      startedAt: now,
      updatedAt: now,
    };
    this.runs.set(id, updated);
    return updated;
  }

  async markSucceeded(
    id: string,
    cinemaId: string,
    payload: unknown,
    counts: CollectionRunCounts,
    telemetry?: { extractionLayer: string; templateVersion?: number | null },
  ): Promise<CollectionRunRecord | null> {
    const run = this.runs.get(id);
    if (!run || run.cinemaId !== cinemaId) {
      return null;
    }

    const now = new Date();
    const updated: CollectionRunRecord = {
      ...run,
      status: 'SUCCEEDED',
      payload,
      filmsCount: counts.filmsCount,
      sessionsCount: counts.sessionsCount,
      extractionLayer: telemetry?.extractionLayer ?? run.extractionLayer,
      templateVersion: telemetry?.templateVersion ?? run.templateVersion,
      finishedAt: now,
      updatedAt: now,
    };
    this.runs.set(id, updated);
    return updated;
  }

  async markFailed(
    id: string,
    cinemaId: string,
    reason: string,
  ): Promise<CollectionRunRecord | null> {
    const run = this.runs.get(id);
    if (!run || run.cinemaId !== cinemaId) {
      return null;
    }

    const now = new Date();
    const updated: CollectionRunRecord = {
      ...run,
      status: 'FAILED',
      failureReason: reason,
      finishedAt: now,
      updatedAt: now,
    };
    this.runs.set(id, updated);
    return updated;
  }
}

class InMemoryWeeklyAgendaRepository extends WeeklyAgendaRepository {
  private readonly agendas = new Map<string, WeeklyAgendaRecord>();

  async findById(
    agendaId: string,
    cinemaId: string,
    cityId: string,
  ): Promise<WeeklyAgendaRecord | null> {
    const agenda = this.agendas.get(agendaId);
    if (!agenda || agenda.cinemaId !== cinemaId) {
      return null;
    }

    const cinema = await cinemaRepositoryRef.findById(cinemaId, cityId);
    return cinema ? agenda : null;
  }

  async findByCinemaAndWeek(
    cinemaId: string,
    cityId: string,
    weekStart: string,
  ): Promise<WeeklyAgendaRecord | null> {
    const cinema = await cinemaRepositoryRef.findById(cinemaId, cityId);
    if (!cinema) {
      return null;
    }

    for (const agenda of this.agendas.values()) {
      if (agenda.cinemaId === cinemaId && agenda.weekStart === weekStart) {
        return agenda;
      }
    }

    return null;
  }

  async createForWeek(
    cinemaId: string,
    cityId: string,
    weekStart: string,
  ): Promise<WeeklyAgendaRecord> {
    const cinema = await cinemaRepositoryRef.findById(cinemaId, cityId);
    if (!cinema) {
      throw new Error('CINEMA_NOT_FOUND');
    }

    const agenda: WeeklyAgendaRecord = {
      id: randomUUID(),
      cinemaId,
      weekStart,
      weekEnd: weekEndFromStart(weekStart),
      status: 'DRAFT',
      films: [],
    };
    this.agendas.set(agenda.id, agenda);
    return agenda;
  }

  async replaceWeekContent(
    agendaId: string,
    cinemaId: string,
    cityId: string,
    films: ReplaceWeekFilmInput[],
  ): Promise<WeeklyAgendaRecord> {
    const existing = await this.findById(agendaId, cinemaId, cityId);
    if (!existing) {
      throw new Error('AGENDA_NOT_FOUND');
    }

    const mappedFilms = films.map((film, filmIndex) => ({
      id: randomUUID(),
      agendaId,
      title: film.title,
      synopsis: film.synopsis ?? null,
      durationMinutes: film.durationMinutes ?? null,
      ageRating: film.ageRating ?? null,
      ticketUrl: film.ticketUrl ?? null,
      posterKey: film.posterKey ?? null,
      posterSourceUrl: film.posterSourceUrl ?? null,
      sortOrder: film.sortOrder ?? filmIndex,
      fieldSources: film.fieldSources,
      sessions: film.sessions.map((session) => ({
        id: randomUUID(),
        filmId: 'pending',
        sessionDate: session.sessionDate,
        startTime: session.startTime,
        room: session.room ?? null,
        format: session.format ?? null,
        priceFullCents: session.priceFullCents ?? null,
        priceHalfCents: session.priceHalfCents ?? null,
        fieldSources: session.fieldSources,
      })),
    }));

    const updated: WeeklyAgendaRecord = {
      ...existing,
      films: mappedFilms.map((film) => ({
        ...film,
        sessions: film.sessions.map((session) => ({
          ...session,
          filmId: film.id,
        })),
      })),
    };

    this.agendas.set(agendaId, updated);
    return updated;
  }

  async updateStatus(
    agendaId: string,
    cinemaId: string,
    cityId: string,
    status: WeeklyAgendaStatus,
  ): Promise<WeeklyAgendaRecord | null> {
    const agenda = await this.findById(agendaId, cinemaId, cityId);
    if (!agenda) {
      return null;
    }

    const updated = { ...agenda, status };
    this.agendas.set(agendaId, updated);
    return updated;
  }
}

class InMemoryCollectionQuotaRepository extends CollectionQuotaRepository {
  private readonly counts = new Map<string, number>();

  private key(cityId: string, periodYm: string): string {
    return `${cityId}:${periodYm}`;
  }

  async getCurrentCount(cityId: string, periodYm: string): Promise<number> {
    return this.counts.get(this.key(cityId, periodYm)) ?? 0;
  }

  async increment(
    cityId: string,
    periodYm: string,
    amount = 1,
  ): Promise<number> {
    const key = this.key(cityId, periodYm);
    const next = (this.counts.get(key) ?? 0) + amount;
    this.counts.set(key, next);
    return next;
  }

  setCount(cityId: string, periodYm: string, count: number): void {
    this.counts.set(this.key(cityId, periodYm), count);
  }
}

class FakeSafeHtmlFetcher extends SafeHtmlFetcherPort {
  async fetchDocument(url: string) {
    return {
      ok: true as const,
      html: `<html><body><h1>ProgramaÃ§Ã£o</h1><p>${url}</p></body></html>`,
      finalUrl: url,
    };
  }

  async fetchImage() {
    return {
      ok: true as const,
      data: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
      contentType: 'image/png',
    };
  }

  async fetchText(url: string) {
    if (url.includes('/_/showtimes/theater-')) {
      return {
        ok: true as const,
        text: JSON.stringify(adorocinemaShowtimesFixture),
        finalUrl: url,
        contentType: 'application/json',
      };
    }

    return {
      ok: true as const,
      text: '{}',
      finalUrl: url,
      contentType: 'application/json',
    };
  }

  async fetchJson(url: string) {
    const textResult = await this.fetchText(url);
    if (!textResult.ok) {
      return textResult;
    }

    return {
      ok: true as const,
      data: JSON.parse(textResult.text),
      finalUrl: textResult.finalUrl,
    };
  }
}

class FakeCinemaProgrammingExtractor extends CinemaProgrammingExtractorPort {
  async extract(input: { weekStart: string }) {
    return {
      layer: 'LLM' as const,
      programming: {
        films: [
          {
            title: 'Filme E2E',
            synopsis: 'Sinopse coletada',
            durationMinutes: 110,
            ageRating: '12',
            ticketUrl: 'https://tickets.example.com/filme',
            posterUrl: 'https://poster.example.com/filme.png',
            sessions: [
              {
                date: input.weekStart,
                startTime: '19:30',
                room: 'Sala 1',
                format: '2D',
                priceFullCents: 3000,
                priceHalfCents: 1500,
              },
            ],
          },
        ],
      },
      templateVersion: null,
    };
  }
}

const inducedTemplateDefinition = {
  schemaVersion: 1 as const,
  filmContainer: { selector: '.film' },
  film: { title: { selector: '.title', transform: 'trim' as const } },
  sessionContainer: { selector: '.session' },
  session: {
    startTime: { selector: '.time', transform: 'time' as const },
    date: { selector: '.date', transform: 'date' as const },
  },
};

let cinemaRepositoryRef: InMemoryCinemaRepository;
let quotaRepositoryRef: InMemoryCollectionQuotaRepository;
let weeklyAgendaRepositoryRef: InMemoryWeeklyAgendaRepository;
let templateRepositoryRef: InMemoryExtractionTemplateRepository;

describe('Cinema agenda (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;

  beforeAll(async () => {
    cinemaRepositoryRef = new InMemoryCinemaRepository();
    quotaRepositoryRef = new InMemoryCollectionQuotaRepository();
    weeklyAgendaRepositoryRef = new InMemoryWeeklyAgendaRepository();
    templateRepositoryRef = new InMemoryExtractionTemplateRepository();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DrizzleService)
      .useValue({
        db: {},
        onModuleInit: async (): Promise<void> => undefined,
        onModuleDestroy: async (): Promise<void> => undefined,
      })
      .overrideProvider(PasswordHasher)
      .useValue({ compare: vi.fn(), hash: vi.fn() })
      .overrideProvider(LoginLockService)
      .useValue({
        isLocked: vi.fn().mockResolvedValue(false),
        recordFailure: vi.fn(),
        clearFailures: vi.fn(),
        onModuleInit: vi.fn(),
        onModuleDestroy: vi.fn(),
      })
      .overrideProvider(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .overrideProvider(UserRepository)
      .useValue({
        findByEmail: vi.fn(),
        findById: vi.fn(async (id: string) => {
          if (id === FRANCHISEE_USER_ID) {
            return new User({
              id: FRANCHISEE_USER_ID,
              email: 'franqueado@example.com',
              passwordHash: 'hash',
              role: 'FRANCHISEE',
            });
          }

          if (id === OTHER_FRANCHISEE_USER_ID) {
            return new User({
              id: OTHER_FRANCHISEE_USER_ID,
              email: 'outro@example.com',
              passwordHash: 'hash',
              role: 'FRANCHISEE',
            });
          }

          return null;
        }),
        save: vi.fn(),
      })
      .overrideProvider(FranchiseeRepository)
      .useValue({
        findByUserId: vi.fn(async (userId: string) => {
          if (userId === FRANCHISEE_USER_ID) {
            return new Franchisee({
              id: FRANCHISEE_ID,
              userId: FRANCHISEE_USER_ID,
              name: 'Franqueado',
              phone: '11999999999',
              commissionRate: 10,
              isActive: true,
            });
          }

          if (userId === OTHER_FRANCHISEE_USER_ID) {
            return new Franchisee({
              id: 'other-franchisee',
              userId: OTHER_FRANCHISEE_USER_ID,
              name: 'Outro',
              phone: '11888888888',
              commissionRate: 10,
              isActive: true,
            });
          }

          return null;
        }),
        listCitiesByFranchiseeId: vi.fn(async (franchiseeId: string) => {
          if (franchiseeId === FRANCHISEE_ID) {
            return [
              {
                cityId: CITY_ID,
                name: 'Campinas',
                stateCode: 'SP',
                slug: 'campinas',
                isActive: true,
              },
            ];
          }

          return [];
        }),
      })
      .overrideProvider(ConfigService)
      .useValue({
        get: (key: string, defaultValue?: unknown) => {
          const overrides: Record<string, unknown> = {
            CINEMA_COLLECTION_MONTHLY_QUOTA: 30,
            CINEMA_EXTRACTION_MAX_CHARS: 60000,
            CINEMA_FETCH_TIMEOUT_MS: 15000,
          };

          return key in overrides ? overrides[key] : defaultValue;
        },
        getOrThrow: (key: string) => key,
      })
      .overrideProvider(CinemaRepository)
      .useValue(cinemaRepositoryRef)
      .overrideProvider(CollectionRunRepository)
      .useValue(new InMemoryCollectionRunRepository())
      .overrideProvider(WeeklyAgendaRepository)
      .useValue(weeklyAgendaRepositoryRef)
      .overrideProvider(CollectionQuotaRepository)
      .useValue(quotaRepositoryRef)
      .overrideProvider(SafeHtmlFetcherPort)
      .useClass(FakeSafeHtmlFetcher)
      .overrideProvider(CinemaProgrammingExtractorPort)
      .useClass(FakeCinemaProgrammingExtractor)
      .overrideProvider(ExtractionTemplateRepository)
      .useValue(templateRepositoryRef)
      .overrideProvider(ExtractionTemplateInductionService)
      .useValue({
        induce: vi.fn(() => ({
          definition: inducedTemplateDefinition,
          selfCheckScore: 0.85,
          filmsCount: 2,
          sessionsCount: 3,
        })),
      })
      .overrideProvider(MediaStoragePort)
      .useValue({
        putObject: vi.fn(async () => ({ valid: true as const })),
        createPresignedUpload: vi.fn(),
        validateUploadedObject: vi.fn(async () => ({ valid: true as const })),
        deleteObject: vi.fn(),
        getPublicUrl: vi.fn(() => 'http://localhost/poster.png'),
        readPublicObject: vi.fn(),
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.setGlobalPrefix('api');
    await app.init();

    jwtService = moduleRef.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    quotaRepositoryRef.setCount(CITY_ID, getCurrentPeriodYm(), 0);
  });

  const authHeader = (userId = FRANCHISEE_USER_ID, role = 'FRANCHISEE'): string =>
    `Bearer ${jwtService.sign({ sub: userId, role })}`;

  it('runs collection inline, saves agenda, and finalizes without writing agenda during collection', async () => {
    const registerResponse = await request(app.getHttpServer())
      .post('/api/v1/franchisee/cinema-agenda/cinemas')
      .set('Authorization', authHeader())
      .send(registerCinemaPayload('Cine E2E'))
      .expect(201);

    const cinemaId = registerResponse.body.cinema.id as string;

    const collectionResponse = await request(app.getHttpServer())
      .post(`/api/v1/franchisee/cinema-agenda/cinemas/${cinemaId}/collections`)
      .set('Authorization', authHeader())
      .send({
        cityId: CITY_ID,
        weekStart: WEEK_START,
        sourceUrl: 'https://cinema.example.com/programacao',
      })
      .expect(202);

    const runId = collectionResponse.body.runId as string;

    const runResponse = await request(app.getHttpServer())
      .get(`/api/v1/franchisee/cinema-agenda/collections/${runId}`)
      .query({ cityId: CITY_ID })
      .set('Authorization', authHeader())
      .expect(200);

    expect(runResponse.body.status).toBe('SUCCEEDED');
    expect(runResponse.body.extractionLayer).toBe('LLM');
    expect(runResponse.body.draft.films).toHaveLength(1);

    await request(app.getHttpServer())
      .get(`/api/v1/franchisee/cinema-agenda/cinemas/${cinemaId}/agendas`)
      .query({ cityId: CITY_ID, weekStart: WEEK_START })
      .set('Authorization', authHeader())
      .expect(404);

    const draftFilm = runResponse.body.draft.films[0];

    const saveResponse = await request(app.getHttpServer())
      .put(`/api/v1/franchisee/cinema-agenda/cinemas/${cinemaId}/agendas`)
      .set('Authorization', authHeader())
      .send({
        cityId: CITY_ID,
        weekStart: WEEK_START,
        collectionRunId: runId,
        films: [
          {
            title: draftFilm.title,
            synopsis: draftFilm.synopsis,
            durationMinutes: draftFilm.durationMinutes,
            ageRating: draftFilm.ageRating,
            ticketUrl: draftFilm.ticketUrl,
            posterKey: draftFilm.posterKey,
            posterSourceUrl: draftFilm.posterUrl,
            sessions: draftFilm.sessions.map(
              (session: {
                date: string;
                startTime: string;
                room: string | null;
                format: string | null;
                priceFullCents: number | null;
                priceHalfCents: number | null;
              }) => ({
                sessionDate: session.date,
                startTime: session.startTime,
                room: session.room,
                format: session.format,
                priceFullCents: session.priceFullCents,
                priceHalfCents: session.priceHalfCents,
              }),
            ),
          },
        ],
      })
      .expect(200);

    const agendaId = saveResponse.body.agenda.id as string;
    expect(saveResponse.body.agenda.films).toHaveLength(1);

    const finalizeResponse = await request(app.getHttpServer())
      .patch(`/api/v1/franchisee/cinema-agenda/agendas/${agendaId}/status`)
      .set('Authorization', authHeader())
      .send({
        cityId: CITY_ID,
        cinemaId,
        status: 'FINALIZED',
      })
      .expect(200);

    expect(finalizeResponse.body.agenda.status).toBe('FINALIZED');
  });

  it('returns 409 when monthly collection quota is exceeded', async () => {
    quotaRepositoryRef.setCount(CITY_ID, getCurrentPeriodYm(), 30);

    const registerResponse = await request(app.getHttpServer())
      .post('/api/v1/franchisee/cinema-agenda/cinemas')
      .set('Authorization', authHeader())
      .send(registerCinemaPayload('Cine Quota'))
      .expect(201);

    const response = await request(app.getHttpServer())
      .post(
        `/api/v1/franchisee/cinema-agenda/cinemas/${registerResponse.body.cinema.id}/collections`,
      )
      .set('Authorization', authHeader())
      .send({
        cityId: CITY_ID,
        weekStart: WEEK_START,
        sourceUrl: 'https://cinema.example.com/quota',
        forceAi: true,
      })
      .expect(409);

    expect(response.body.reason).toBe(CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON);
  });

  it('returns 403 when franchisee has no access to the city', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/franchisee/cinema-agenda/cinemas')
      .query({ cityId: OTHER_CITY_ID, weekStart: WEEK_START })
      .set('Authorization', authHeader(OTHER_FRANCHISEE_USER_ID))
      .expect(403);

    expect(response.body.reason).toBe(CINEMA_CITY_SCOPE_FORBIDDEN_REASON);
  });

  it('blocks recoleta until replaceConfirmed and then allows replacement', async () => {
    const registerResponse = await request(app.getHttpServer())
      .post('/api/v1/franchisee/cinema-agenda/cinemas')
      .set('Authorization', authHeader())
      .send(registerCinemaPayload('Cine Recoleta'))
      .expect(201);

    const cinemaId = registerResponse.body.cinema.id as string;

    const firstCollection = await request(app.getHttpServer())
      .post(`/api/v1/franchisee/cinema-agenda/cinemas/${cinemaId}/collections`)
      .set('Authorization', authHeader())
      .send({
        cityId: CITY_ID,
        weekStart: WEEK_START,
        sourceUrl: 'https://cinema.example.com/recoleta-1',
      })
      .expect(202);

    const firstRun = await request(app.getHttpServer())
      .get(
        `/api/v1/franchisee/cinema-agenda/collections/${firstCollection.body.runId}`,
      )
      .query({ cityId: CITY_ID })
      .set('Authorization', authHeader())
      .expect(200);

    const draftFilm = firstRun.body.draft.films[0];

    const firstSave = await request(app.getHttpServer())
      .put(`/api/v1/franchisee/cinema-agenda/cinemas/${cinemaId}/agendas`)
      .set('Authorization', authHeader())
      .send({
        cityId: CITY_ID,
        weekStart: WEEK_START,
        collectionRunId: firstCollection.body.runId,
        films: [
          {
            title: draftFilm.title,
            synopsis: draftFilm.synopsis,
            sessions: draftFilm.sessions.map(
              (session: {
                date: string;
                startTime: string;
                priceFullCents: number | null;
              }) => ({
                sessionDate: session.date,
                startTime: session.startTime,
                priceFullCents: session.priceFullCents + 100,
                priceHalfCents: null,
                room: null,
                format: null,
              }),
            ),
          },
        ],
      })
      .expect(200);

    expect(
      firstSave.body.agenda.films[0].fieldSources.priceFullCents ??
        firstSave.body.agenda.films[0].sessions[0].fieldSources.priceFullCents,
    ).toBeDefined();

    const secondCollection = await request(app.getHttpServer())
      .post(`/api/v1/franchisee/cinema-agenda/cinemas/${cinemaId}/collections`)
      .set('Authorization', authHeader())
      .send({
        cityId: CITY_ID,
        weekStart: WEEK_START,
        sourceUrl: 'https://cinema.example.com/recoleta-2',
      })
      .expect(202);

    const secondRun = await request(app.getHttpServer())
      .get(
        `/api/v1/franchisee/cinema-agenda/collections/${secondCollection.body.runId}`,
      )
      .query({ cityId: CITY_ID })
      .set('Authorization', authHeader())
      .expect(200);

    const blocked = await request(app.getHttpServer())
      .put(`/api/v1/franchisee/cinema-agenda/cinemas/${cinemaId}/agendas`)
      .set('Authorization', authHeader())
      .send({
        cityId: CITY_ID,
        weekStart: WEEK_START,
        collectionRunId: secondCollection.body.runId,
        films: [
          {
            title: secondRun.body.draft.films[0].title,
            sessions: secondRun.body.draft.films[0].sessions.map(
              (session: { date: string; startTime: string }) => ({
                sessionDate: session.date,
                startTime: session.startTime,
              }),
            ),
          },
        ],
      })
      .expect(409);

    expect(blocked.body.reason).toBe(CINEMA_AGENDA_REPLACE_NOT_CONFIRMED_REASON);

    await request(app.getHttpServer())
      .put(`/api/v1/franchisee/cinema-agenda/cinemas/${cinemaId}/agendas`)
      .set('Authorization', authHeader())
      .send({
        cityId: CITY_ID,
        weekStart: WEEK_START,
        collectionRunId: secondCollection.body.runId,
        replaceConfirmed: true,
        films: [
          {
            title: secondRun.body.draft.films[0].title,
            sessions: secondRun.body.draft.films[0].sessions.map(
              (session: { date: string; startTime: string }) => ({
                sessionDate: session.date,
                startTime: session.startTime,
              }),
            ),
          },
        ],
      })
      .expect(200);
  });

  it('exposes proposedTemplate on run, supports approve/reject, and blocks cross-city access', async () => {
    const registerResponse = await request(app.getHttpServer())
      .post('/api/v1/franchisee/cinema-agenda/cinemas')
      .set('Authorization', authHeader())
      .send(registerCinemaPayload('Cine Proposed E2E'))
      .expect(201);

    const cinemaId = registerResponse.body.cinema.id as string;

    await request(app.getHttpServer())
      .get(
        `/api/v1/franchisee/cinema-agenda/cinemas/${cinemaId}/extraction-template/proposed`,
      )
      .query({ cityId: CITY_ID })
      .set('Authorization', authHeader())
      .expect(404);

    const collectionResponse = await request(app.getHttpServer())
      .post(`/api/v1/franchisee/cinema-agenda/cinemas/${cinemaId}/collections`)
      .set('Authorization', authHeader())
      .send({
        cityId: CITY_ID,
        weekStart: WEEK_START,
        sourceUrl: 'https://cinema.example.com/programacao-proposta',
      })
      .expect(202);

    const runId = collectionResponse.body.runId as string;

    const runResponse = await request(app.getHttpServer())
      .get(`/api/v1/franchisee/cinema-agenda/collections/${runId}`)
      .query({ cityId: CITY_ID })
      .set('Authorization', authHeader())
      .expect(200);

    expect(runResponse.body.proposedTemplate).toMatchObject({
      selfCheckScore: 0.85,
      filmsCount: 2,
      sessionsCount: 3,
    });

    const templateId = runResponse.body.proposedTemplate.templateId as string;

    const proposedResponse = await request(app.getHttpServer())
      .get(
        `/api/v1/franchisee/cinema-agenda/cinemas/${cinemaId}/extraction-template/proposed`,
      )
      .query({ cityId: CITY_ID })
      .set('Authorization', authHeader())
      .expect(200);

    expect(proposedResponse.body.proposed.templateId).toBe(templateId);

    await request(app.getHttpServer())
      .get(
        `/api/v1/franchisee/cinema-agenda/cinemas/${cinemaId}/extraction-template/proposed`,
      )
      .query({ cityId: OTHER_CITY_ID })
      .set('Authorization', authHeader())
      .expect(403);

    const approveResponse = await request(app.getHttpServer())
      .post(
        `/api/v1/franchisee/cinema-agenda/cinemas/${cinemaId}/extraction-template/proposed/approve`,
      )
      .set('Authorization', authHeader())
      .send({ cityId: CITY_ID, templateId })
      .expect(200);

    expect(approveResponse.body.template.status).toBe('ACTIVE');

    await request(app.getHttpServer())
      .get(
        `/api/v1/franchisee/cinema-agenda/cinemas/${cinemaId}/extraction-template/proposed`,
      )
      .query({ cityId: CITY_ID })
      .set('Authorization', authHeader())
      .expect(404);
  });

  it('rejects proposed template and leaves no active template', async () => {
    const registerResponse = await request(app.getHttpServer())
      .post('/api/v1/franchisee/cinema-agenda/cinemas')
      .set('Authorization', authHeader())
      .send(registerCinemaPayload(`Cine Reject E2E ${Date.now()}`))
      .expect(201);

    const cinemaId = registerResponse.body.cinema.id as string;

    const proposed = await templateRepositoryRef.createProposedVersion({
      cinemaId,
      host: 'cinema.example.com',
      definition: inducedTemplateDefinition,
      selfCheckScore: 0.8,
      proposedFilmsCount: 2,
      proposedSessionsCount: 3,
    });

    await request(app.getHttpServer())
      .post(
        `/api/v1/franchisee/cinema-agenda/cinemas/${cinemaId}/extraction-template/proposed/reject`,
      )
      .set('Authorization', authHeader())
      .send({ cityId: CITY_ID, templateId: proposed.id })
      .expect(204);

    await request(app.getHttpServer())
      .get(
        `/api/v1/franchisee/cinema-agenda/cinemas/${cinemaId}/extraction-template/proposed`,
      )
      .query({ cityId: CITY_ID })
      .set('Authorization', authHeader())
      .expect(404);
  });
});

describe('Cinema agenda - AdoroCinema deterministic path (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;

  beforeAll(async () => {
    cinemaRepositoryRef = new InMemoryCinemaRepository();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DrizzleService)
      .useValue({
        db: {},
        onModuleInit: async (): Promise<void> => undefined,
        onModuleDestroy: async (): Promise<void> => undefined,
      })
      .overrideProvider(PasswordHasher)
      .useValue({ compare: vi.fn(), hash: vi.fn() })
      .overrideProvider(LoginLockService)
      .useValue({
        isLocked: vi.fn().mockResolvedValue(false),
        recordFailure: vi.fn(),
        clearFailures: vi.fn(),
        onModuleInit: vi.fn(),
        onModuleDestroy: vi.fn(),
      })
      .overrideProvider(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .overrideProvider(UserRepository)
      .useValue({
        findByEmail: vi.fn(),
        findById: vi.fn(async (id: string) =>
          id === FRANCHISEE_USER_ID
            ? new User({
                id: FRANCHISEE_USER_ID,
                email: 'franqueado@example.com',
                passwordHash: 'hash',
                role: 'FRANCHISEE',
              })
            : null,
        ),
        save: vi.fn(),
      })
      .overrideProvider(FranchiseeRepository)
      .useValue({
        findByUserId: vi.fn(async () =>
          new Franchisee({
            id: FRANCHISEE_ID,
            userId: FRANCHISEE_USER_ID,
            name: 'Franqueado',
            phone: '11999999999',
            commissionRate: 10,
            isActive: true,
          }),
        ),
        listCitiesByFranchiseeId: vi.fn(async () => [
          {
            cityId: CITY_ID,
            name: 'Campinas',
            stateCode: 'SP',
            slug: 'campinas',
            isActive: true,
          },
        ]),
      })
      .overrideProvider(ConfigService)
      .useValue({
        get: (key: string, defaultValue?: unknown) => {
          const overrides: Record<string, unknown> = {
            CINEMA_COLLECTION_MONTHLY_QUOTA: 30,
            CINEMA_EXTRACTION_LAYERS: 'STRUCTURED_DATA,SITE_ADAPTER',
            CINEMA_FETCH_TIMEOUT_MS: 15000,
          };

          return key in overrides ? overrides[key] : defaultValue;
        },
        getOrThrow: (key: string) => key,
      })
      .overrideProvider(CinemaRepository)
      .useValue(cinemaRepositoryRef)
      .overrideProvider(CollectionRunRepository)
      .useValue(new InMemoryCollectionRunRepository())
      .overrideProvider(WeeklyAgendaRepository)
      .useValue(new InMemoryWeeklyAgendaRepository())
      .overrideProvider(CollectionQuotaRepository)
      .useValue(new InMemoryCollectionQuotaRepository())
      .overrideProvider(ExtractionTemplateRepository)
      .useValue(new InMemoryExtractionTemplateRepository())
      .overrideProvider(SafeHtmlFetcherPort)
      .useClass(FakeSafeHtmlFetcher)
      .overrideProvider(MediaStoragePort)
      .useValue({
        putObject: vi.fn(async () => ({ valid: true as const })),
        createPresignedUpload: vi.fn(),
        validateUploadedObject: vi.fn(async () => ({ valid: true as const })),
        deleteObject: vi.fn(),
        getPublicUrl: vi.fn(() => 'http://localhost/poster.png'),
        readPublicObject: vi.fn(),
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.setGlobalPrefix('api');
    await app.init();

    jwtService = moduleRef.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  const authHeader = (): string =>
    `Bearer ${jwtService.sign({ sub: FRANCHISEE_USER_ID, role: 'FRANCHISEE' })}`;

  it('registers cinema with AdoroCinema programming URL', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/franchisee/cinema-agenda/cinemas')
      .set('Authorization', authHeader())
      .send(registerCinemaPayload('Cine Adoro E2E'))
      .expect(201);

    expect(response.body.cinema.programmingUrl).toBe(
      ADOROCINEMA_PROGRAMMING_URL,
    );
  });

  it('rejects non-AdoroCinema programming URL on register', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/franchisee/cinema-agenda/cinemas')
      .set('Authorization', authHeader())
      .send({
        cityId: CITY_ID,
        name: 'Cine URL invÃ¡lida',
        programmingUrl: 'https://cinema.example.com/programacao',
      })
      .expect(400);

    expect(response.body.reason).toBe(CINEMA_PROGRAMMING_URL_INVALID_REASON);
  });

  it('collects using saved programming URL without body sourceUrl', async () => {
    const registerResponse = await request(app.getHttpServer())
      .post('/api/v1/franchisee/cinema-agenda/cinemas')
      .set('Authorization', authHeader())
      .send(registerCinemaPayload('Cine Coleta Adoro'))
      .expect(201);

    const cinemaId = registerResponse.body.cinema.id as string;

    const collectionResponse = await request(app.getHttpServer())
      .post(`/api/v1/franchisee/cinema-agenda/cinemas/${cinemaId}/collections`)
      .set('Authorization', authHeader())
      .send({
        cityId: CITY_ID,
        weekStart: WEEK_START,
      })
      .expect(202);

    const runResponse = await request(app.getHttpServer())
      .get(
        `/api/v1/franchisee/cinema-agenda/collections/${collectionResponse.body.runId}`,
      )
      .query({ cityId: CITY_ID })
      .set('Authorization', authHeader())
      .expect(200);

    expect(runResponse.body.status).toBe('SUCCEEDED');
    expect(runResponse.body.extractionLayer).toBe('SITE_ADAPTER');
    expect(runResponse.body.draft.films.length).toBeGreaterThan(0);
    expect(runResponse.body.draft.films[0].title).toContain('Patrulha Canina');
  });
});
