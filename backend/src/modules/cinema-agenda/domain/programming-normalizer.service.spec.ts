import { ProgrammingNormalizerService } from '~/modules/cinema-agenda/domain/programming-normalizer.service';

describe('ProgrammingNormalizerService', () => {
  const service = new ProgrammingNormalizerService();
  const weekStart = '2026-08-11';

  it('parses Brazilian prices into integer cents', () => {
    const result = service.normalize(
      {
        films: [
          {
            title: 'Filme A',
            sessions: [
              {
                date: '2026-08-11',
                startTime: '14:30',
                priceFullCents: 'R$ 24,00',
                priceHalfCents: 'R$ 12,50',
              },
            ],
          },
        ],
      },
      weekStart,
    );

    expect(result.films[0]?.sessions[0]).toMatchObject({
      priceFullCents: 2400,
      priceHalfCents: 1250,
    });
  });

  it('normalizes start times to HH:mm', () => {
    const result = service.normalize(
      {
        films: [
          {
            title: 'Filme B',
            sessions: [
              { date: '2026-08-11', startTime: '9h05' },
              { date: '2026-08-12', startTime: '21:5' },
            ],
          },
        ],
      },
      weekStart,
    );

    expect(result.films[0]?.sessions).toEqual([
      expect.objectContaining({ date: '2026-08-11', startTime: '09:05' }),
      expect.objectContaining({ date: '2026-08-12', startTime: '21:05' }),
    ]);
  });

  it('resolves weekday names within the informed week', () => {
    const result = service.normalize(
      {
        films: [
          {
            title: 'Filme C',
            sessions: [
              { date: 'segunda', startTime: '14:00' },
              { date: 'domingo', startTime: '20:00' },
            ],
          },
        ],
      },
      weekStart,
    );

    expect(result.films[0]?.sessions).toEqual([
      expect.objectContaining({ date: '2026-08-11', startTime: '14:00' }),
      expect.objectContaining({ date: '2026-08-17', startTime: '20:00' }),
    ]);
  });

  it('discards sessions outside the Monday-Sunday window', () => {
    const result = service.normalize(
      {
        films: [
          {
            title: 'Filme D',
            sessions: [
              { date: '2026-08-10', startTime: '14:00' },
              { date: '2026-08-18', startTime: '14:00' },
              { date: '2026-08-15', startTime: '18:30', priceFullCents: null },
            ],
          },
        ],
      },
      weekStart,
    );

    expect(result.films[0]?.sessions).toEqual([
      expect.objectContaining({
        date: '2026-08-15',
        startTime: '18:30',
        priceFullCents: null,
      }),
    ]);
  });

  it('merges duplicate film titles and combines their sessions', () => {
    const result = service.normalize(
      {
        films: [
          {
            title: 'Filme F',
            sessions: [{ date: '2026-08-11', startTime: '14:00' }],
          },
          {
            title: 'filme f',
            sessions: [{ date: '2026-08-12', startTime: '18:00' }],
          },
        ],
      },
      weekStart,
    );

    expect(result.films).toHaveLength(1);
    expect(result.films[0]?.sessions).toHaveLength(2);
  });
});
