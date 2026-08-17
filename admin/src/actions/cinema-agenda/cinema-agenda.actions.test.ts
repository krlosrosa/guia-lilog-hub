vi.mock('server-only', () => ({}));

const mocks = vi.hoisted(() => ({
  assertFranchisee: vi.fn(),
  apiClientGet: vi.fn(),
  apiMutateJson: vi.fn(),
  apiRaw: vi.fn(),
  readApiErrorPayload: vi.fn(),
  revalidatePath: vi.fn(),
  loadCinemaAgendaPageContext: vi.fn(),
  listCityCurationEstablishments: vi.fn(),
  notFound: vi.fn(),
}));

vi.mock('~/lib/assert-role', () => ({
  assertFranchisee: mocks.assertFranchisee,
}));

vi.mock('~/lib/api-client', () => ({
  apiClient: {
    get: mocks.apiClientGet,
  },
  apiMutateJson: mocks.apiMutateJson,
  apiRaw: mocks.apiRaw,
  readApiErrorPayload: mocks.readApiErrorPayload,
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
}));

vi.mock('next/navigation', () => ({
  notFound: mocks.notFound,
  unstable_rethrow: () => {},
}));

vi.mock('~/features/cinema-agenda/load-cinema-agenda-context', () => ({
  loadCinemaAgendaPageContext: mocks.loadCinemaAgendaPageContext,
  readCitySearchParam: (params: Record<string, string | undefined>) =>
    params.cidade,
  readWeekSearchParam: (params: Record<string, string | undefined>) =>
    params.semana,
}));

vi.mock('~/actions/taxonomy-city/curation.actions', () => ({
  listCityCurationEstablishments: mocks.listCityCurationEstablishments,
}));

import {
  mapCinemaAgendaReasonToMessage,
  mapCinemaCollectionFailureToMessage,
  CINEMA_COLLECTION_NO_SESSIONS_REASON,
  CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON,
  CINEMA_COLLECTION_URL_UNREACHABLE_REASON,
} from '~/features/cinema-agenda/cinema-agenda-reason-messages';

describe('cinema-agenda.actions', () => {
  let listCinemasWeekOverview: typeof import('~/actions/cinema-agenda/cinema-agenda.actions').listCinemasWeekOverview;
  let prefetchCinemaAgendaListPage: typeof import('~/actions/cinema-agenda/cinema-agenda.actions').prefetchCinemaAgendaListPage;
  let registerStandaloneCinema: typeof import('~/actions/cinema-agenda/cinema-agenda.actions').registerStandaloneCinema;
  let startCinemaCollection: typeof import('~/actions/cinema-agenda/cinema-agenda.actions').startCinemaCollection;

  beforeAll(async () => {
    const mod = await import('~/actions/cinema-agenda/cinema-agenda.actions');
    listCinemasWeekOverview = mod.listCinemasWeekOverview;
    prefetchCinemaAgendaListPage = mod.prefetchCinemaAgendaListPage;
    registerStandaloneCinema = mod.registerStandaloneCinema;
    startCinemaCollection = mod.startCinemaCollection;
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.assertFranchisee.mockResolvedValue(undefined);
    mocks.loadCinemaAgendaPageContext.mockResolvedValue({
      cityId: 'city-1',
      cityLabel: 'Cidade — SP',
      invalidCityFallback: false,
      cities: [],
      weekStart: '2026-08-10',
    });
  });

  it('listCinemasWeekOverview calls API with cityId and weekStart', async () => {
    mocks.apiClientGet.mockResolvedValue({
      cinemas: [],
      quotaUsed: 2,
      quotaLimit: 30,
    });

    const result = await listCinemasWeekOverview({
      cityId: 'city-1',
      weekStart: '2026-08-10',
    });

    expect(mocks.assertFranchisee).toHaveBeenCalled();
    expect(mocks.apiClientGet).toHaveBeenCalledWith(
      '/v1/franchisee/cinema-agenda/cinemas?cityId=city-1&weekStart=2026-08-10',
    );
    expect(result.quotaUsed).toBe(2);
  });

  it('prefetchCinemaAgendaListPage bundles overview data', async () => {
    mocks.apiClientGet.mockResolvedValue({
      cinemas: [
        {
          id: 'cinema-1',
          name: 'Cine Test',
          establishmentId: null,
          addressLine: null,
          agendaStatus: 'NONE',
          filmsCount: 0,
          sessionsCount: 0,
          lastCollection: null,
        },
      ],
      quotaUsed: 0,
      quotaLimit: 30,
    });

    const page = await prefetchCinemaAgendaListPage({
      cidade: 'city-1',
      semana: '2026-08-10',
    });

    expect(page.cityId).toBe('city-1');
    expect(page.weekStart).toBe('2026-08-10');
    expect(page.cinemas).toHaveLength(1);
  });

  it('registerStandaloneCinema persists cinema via POST', async () => {
    mocks.apiMutateJson.mockResolvedValue({
      ok: true,
      data: {
        cinema: {
          id: 'cinema-1',
          cityId: 'city-1',
          name: 'Cine Central',
          establishmentId: null,
          addressLine: 'Rua A',
        },
      },
      status: 201,
    });

    const result = await registerStandaloneCinema({
      cityId: 'city-1',
      name: 'Cine Central',
      addressLine: 'Rua A',
      programmingUrl: 'https://cinecentral.example/programacao',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.name).toBe('Cine Central');
    }
    expect(mocks.apiMutateJson).toHaveBeenCalledWith(
      '/v1/franchisee/cinema-agenda/cinemas',
      'POST',
      {
        cityId: 'city-1',
        name: 'Cine Central',
        addressLine: 'Rua A',
        programmingUrl: 'https://cinecentral.example/programacao',
      },
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/agenda-cinema');
  });

  it('startCinemaCollection sends forceAi when requested', async () => {
    mocks.apiMutateJson.mockResolvedValue({
      ok: true,
      data: { runId: 'run-1', status: 'PENDING' },
      status: 202,
    });

    await startCinemaCollection({
      cityId: 'city-1',
      cinemaId: 'cinema-1',
      weekStart: '2026-08-10',
      sourceUrl: 'https://cinema.example.com/programacao',
      forceAi: true,
    });

    expect(mocks.apiMutateJson).toHaveBeenCalledWith(
      '/v1/franchisee/cinema-agenda/cinemas/cinema-1/collections',
      'POST',
      {
        cityId: 'city-1',
        weekStart: '2026-08-10',
        sourceUrl: 'https://cinema.example.com/programacao',
        forceAi: true,
      },
    );
  });

  it('startCinemaCollection maps quota exceeded reason', async () => {
    mocks.apiMutateJson.mockResolvedValue({
      ok: false,
      payload: { reason: CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON },
      status: 409,
    });

    const result = await startCinemaCollection({
      cityId: 'city-1',
      cinemaId: 'cinema-1',
      weekStart: '2026-08-10',
      sourceUrl: 'https://cinema.example.com/programacao',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe(CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON);
      expect(result.error.message).toBe(
        mapCinemaAgendaReasonToMessage(CINEMA_COLLECTION_QUOTA_EXCEEDED_REASON),
      );
    }
  });
});

describe('cinema-agenda-reason-messages', () => {
  it('maps collection failure reasons to user-facing messages', () => {
    expect(
      mapCinemaCollectionFailureToMessage(CINEMA_COLLECTION_URL_UNREACHABLE_REASON),
    ).toContain('acessar');
    expect(
      mapCinemaCollectionFailureToMessage(CINEMA_COLLECTION_NO_SESSIONS_REASON),
    ).toContain('sessão');
  });
});
