import { SearchRankingService } from '~/modules/discovery/domain/search-ranking.service';
import type { CandidateRow } from '~/modules/discovery/domain/semantic-profile.types';

describe('SearchRankingService', () => {
  const service = new SearchRankingService();

  const baseCandidate = (
    overrides: Partial<CandidateRow> & Pick<CandidateRow, 'establishmentId'>,
  ): CandidateRow => ({
    establishmentId: overrides.establishmentId,
    name: overrides.name ?? 'Candidate',
    slug: overrides.slug ?? 'candidate',
    neighborhood: overrides.neighborhood ?? 'Centro',
    similarity: overrides.similarity ?? 0.8,
    lat: overrides.lat ?? -22.3145,
    lng: overrides.lng ?? -49.0601,
    averageRating: overrides.averageRating ?? 4,
    businessHours: overrides.businessHours ?? {
      monday: { intervals: [{ open: '09:00', close: '18:00' }] },
    },
    isComplete: overrides.isComplete ?? true,
    billingEligible: overrides.billingEligible ?? true,
    billingEligibleUntil: overrides.billingEligibleUntil ?? null,
  });

  it('orders higher-rated and closer candidates when similarity ties', () => {
    const referenceDate = new Date('2026-08-14T15:00:00.000Z');
    const ranked = service.rankCandidates({
      candidates: [
        baseCandidate({
          establishmentId: 'a',
          averageRating: 3,
          lat: -22.4,
          lng: -49.1,
        }),
        baseCandidate({
          establishmentId: 'b',
          averageRating: 5,
          lat: -22.3145,
          lng: -49.0601,
        }),
      ],
      minSimilarity: 0.3,
      weights: {
        similarity: 0.5,
        rating: 0.3,
        proximity: 0.15,
        openNow: 0.05,
      },
      referenceDate,
      origin: { lat: -22.3145, lng: -49.0601 },
    });

    expect(ranked[0]?.establishmentId).toBe('b');
    expect(ranked[0]?.neighborhood).toBe('Centro');
  });

  it('returns empty list when no candidate passes similarity threshold', () => {
    const ranked = service.rankCandidates({
      candidates: [
        baseCandidate({ establishmentId: 'a', similarity: 0.1 }),
      ],
      minSimilarity: 0.35,
      weights: {
        similarity: 0.5,
        rating: 0.2,
        proximity: 0.2,
        openNow: 0.1,
      },
      referenceDate: new Date('2026-08-14T15:00:00.000Z'),
    });

    expect(ranked).toEqual([]);
  });

  it('excludes closed candidates when openNow filter is enabled', () => {
    const sundayAfternoon = new Date('2026-08-16T17:00:00.000Z');
    const ranked = service.rankCandidates({
      candidates: [
        baseCandidate({
          establishmentId: 'closed',
          businessHours: { sunday: { closed: true } },
        }),
        baseCandidate({
          establishmentId: 'open',
          businessHours: {
            sunday: { intervals: [{ open: '09:00', close: '18:00' }] },
          },
        }),
      ],
      minSimilarity: 0.3,
      weights: {
        similarity: 0.5,
        rating: 0.2,
        proximity: 0.2,
        openNow: 0.1,
      },
      referenceDate: sundayAfternoon,
      openNowFilter: true,
    });

    expect(ranked.map((item) => item.establishmentId)).toEqual(['open']);
  });
});
