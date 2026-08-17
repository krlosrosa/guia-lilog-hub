import { DiscoverySearchFacade } from '~/modules/discovery/application/facades/discovery-search.facade';
import { DiscoverySemanticSearchAdapter } from '~/modules/guide-assistant/infra/discovery-semantic-search.adapter';

describe('DiscoverySemanticSearchAdapter', () => {
  const facade: Pick<DiscoverySearchFacade, 'search'> = {
    search: vi.fn(),
  };

  const adapter = new DiscoverySemanticSearchAdapter(
    facade as DiscoverySearchFacade,
  );

  beforeEach(() => {
    vi.mocked(facade.search).mockReset();
  });

  it('over-fetches, excludes ids, maps fields and computes hasMore', async () => {
    vi.mocked(facade.search).mockResolvedValue({
      items: [
        {
          establishmentId: 'a',
          name: 'A',
          slug: 'a',
          neighborhood: 'Centro',
          similarity: 0.9,
          score: 0.8,
          signals: {
            similarity: 0.9,
            rating: 0.8,
            proximity: 0,
            openNow: 1,
            completeness: 1,
          },
        },
        {
          establishmentId: 'b',
          name: 'B',
          slug: 'b',
          neighborhood: null,
          similarity: 0.85,
          score: 0.75,
          signals: {
            similarity: 0.85,
            rating: 0.7,
            proximity: 0,
            openNow: 0,
            completeness: 1,
          },
        },
        {
          establishmentId: 'c',
          name: 'C',
          slug: 'c',
          neighborhood: 'Jardins',
          similarity: 0.8,
          score: 0.7,
          signals: {
            similarity: 0.8,
            rating: 0.6,
            proximity: 0,
            openNow: 0,
            completeness: 1,
          },
        },
      ],
      params: {
        minSimilarity: 0.35,
        weights: {
          similarity: 0.5,
          rating: 0.2,
          proximity: 0.2,
          openNow: 0.1,
        },
        candidateLimit: 50,
        billingVitrineGateEnabled: false,
      },
    });

    const result = await adapter.search({
      cityId: 'city-1',
      query: 'barbearia',
      excludeIds: ['a'],
      limit: 1,
    });

    expect(facade.search).toHaveBeenCalledWith({
      cityId: 'city-1',
      query: 'barbearia',
      limit: 2,
    });
    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0]?.id).toBe('b');
    expect(result.hasMore).toBe(true);
    expect(result.debug.candidatesEvaluated).toBe(3);
    expect(result.debug.minSimilarity).toBe(0.35);
  });

  it('caps over-fetch at 50', async () => {
    vi.mocked(facade.search).mockResolvedValue({
      items: [],
      params: {
        minSimilarity: 0.35,
        weights: {
          similarity: 0.5,
          rating: 0.2,
          proximity: 0.2,
          openNow: 0.1,
        },
        candidateLimit: 50,
        billingVitrineGateEnabled: false,
      },
    });

    await adapter.search({
      cityId: 'city-1',
      query: 'barbearia',
      excludeIds: new Array(45).fill(0).map((_, index) => `id-${index}`),
      limit: 5,
    });

    expect(facade.search).toHaveBeenCalledWith({
      cityId: 'city-1',
      query: 'barbearia',
      limit: 50,
    });
  });
});
