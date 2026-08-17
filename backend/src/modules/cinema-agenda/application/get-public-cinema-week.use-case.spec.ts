import { Test } from '@nestjs/testing';

import { GetPublicCinemaWeekUseCase } from '~/modules/cinema-agenda/application/get-public-cinema-week.use-case';
import { CINEMA_AGENDA_WEEK_INVALID_REASON } from '~/modules/cinema-agenda/domain/cinema-agenda-reason-codes';
import { PublicCinemaReadRepository } from '~/modules/cinema-agenda/domain/public-cinema-read-repository.port';
import { CitiesFacade } from '~/modules/cities/application/facades/cities.facade';
import { CITY_NOT_FOUND_REASON } from '~/modules/cities/domain/city-reason-codes';
import { MediaStoragePort } from '~/modules/media/domain/media-storage.port';

describe('GetPublicCinemaWeekUseCase', () => {
  const citySlug = 'bauru';
  const weekStart = '2026-08-10';

  let useCase: GetPublicCinemaWeekUseCase;
  let findActiveBySlug: ReturnType<typeof vi.fn>;
  let findFinalizedWeek: ReturnType<typeof vi.fn>;
  let listNavigableWeeks: ReturnType<typeof vi.fn>;
  let getPublicUrl: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    findActiveBySlug = vi.fn();
    findFinalizedWeek = vi.fn();
    listNavigableWeeks = vi.fn();
    getPublicUrl = vi.fn((key: string | null) =>
      key ? `https://media.test/${key}` : null,
    );

    const moduleRef = await Test.createTestingModule({
      providers: [
        GetPublicCinemaWeekUseCase,
        {
          provide: CitiesFacade,
          useValue: { findActiveBySlug },
        },
        {
          provide: PublicCinemaReadRepository,
          useValue: { findFinalizedWeek, listNavigableWeeks },
        },
        {
          provide: MediaStoragePort,
          useValue: { getPublicUrl },
        },
      ],
    }).compile();

    useCase = moduleRef.get(GetPublicCinemaWeekUseCase);
  });

  it('returns 404 reason when city is missing', async () => {
    findActiveBySlug.mockResolvedValue(null);

    const result = await useCase.execute({ citySlug, weekStart });

    expect(result).toEqual({
      success: false,
      reason: CITY_NOT_FOUND_REASON,
    });
  });

  it('returns invalid week when weekStart is not Monday', async () => {
    findActiveBySlug.mockResolvedValue({
      cityId: 'city-1',
      name: 'Bauru',
      slug: citySlug,
      hostname: null,
    });

    const result = await useCase.execute({ citySlug, weekStart: '2026-08-11' });

    expect(result).toEqual({
      success: false,
      reason: CINEMA_AGENDA_WEEK_INVALID_REASON,
    });
  });

  it('returns snapshot with posterUrl and no operational fields', async () => {
    findActiveBySlug.mockResolvedValue({
      cityId: 'city-1',
      name: 'Bauru',
      slug: citySlug,
      hostname: null,
    });
    listNavigableWeeks.mockResolvedValue([weekStart, '2026-08-17']);
    findFinalizedWeek.mockResolvedValue([
      {
        id: 'cinema-1',
        name: 'Cinemark',
        addressLine: 'Av. Principal',
        establishmentSlug: 'cinemark-bauru',
        films: [
          {
            id: 'film-1',
            title: 'Filme A',
            synopsis: 'Sinopse',
            durationMinutes: 120,
            ageRating: '12',
            ticketUrl: 'https://cinema.example/ticket',
            posterKey: 'cinemas/poster.jpg',
            sortOrder: 0,
            sessions: [
              {
                sessionDate: '2026-08-10',
                startTime: '19:00:00',
                room: 'Sala 1',
                format: '2D Dublado',
                priceFullCents: 3000,
                priceHalfCents: 1500,
              },
            ],
          },
        ],
      },
    ]);

    const result = await useCase.execute({ citySlug, weekStart });

    expect(result.success).toBe(true);
    if (!result.success) {
      return;
    }

    expect(result.snapshot.weekEnd).toBe('2026-08-16');
    expect(result.snapshot.navigableWeeks).toEqual([weekStart, '2026-08-17']);
    expect(result.snapshot.cinemas[0]?.films[0]).toMatchObject({
      posterUrl: 'https://media.test/cinemas/poster.jpg',
      title: 'Filme A',
    });
    expect(result.snapshot.cinemas[0]?.films[0]).not.toHaveProperty('posterKey');
    expect(result.snapshot.cinemas[0]?.films[0]).not.toHaveProperty(
      'fieldSources',
    );
    expect(getPublicUrl).toHaveBeenCalledWith('cinemas/poster.jpg');
  });

  it('returns empty cinemas when no finalized agenda exists', async () => {
    findActiveBySlug.mockResolvedValue({
      cityId: 'city-1',
      name: 'Bauru',
      slug: citySlug,
      hostname: null,
    });
    listNavigableWeeks.mockResolvedValue([]);
    findFinalizedWeek.mockResolvedValue([]);

    const result = await useCase.execute({ citySlug, weekStart });

    expect(result.success).toBe(true);
    if (!result.success) {
      return;
    }

    expect(result.snapshot.cinemas).toEqual([]);
  });
});
