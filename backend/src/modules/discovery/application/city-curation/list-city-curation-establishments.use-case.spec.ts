import { ListCityCurationEstablishmentsUseCase } from '~/modules/discovery/application/city-curation/list-city-curation-establishments.use-case';
import type { CityScopePort } from '~/modules/discovery/domain/city-scope.port';
import type { CurationRepository } from '~/modules/discovery/domain/curation-repository.port';
import { DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON } from '~/modules/discovery/domain/discovery-reason-codes';
import { InMemoryCityScopePort } from '~/testing/fakes/in-memory-city-scope.port';

describe('ListCityCurationEstablishmentsUseCase', () => {
  const actor = { userId: 'user-1', role: 'FRANCHISEE' as const };
  const cityId = 'city-a';

  let cityScopePort: InMemoryCityScopePort;
  let curationRepository: { listForCuration: ReturnType<typeof vi.fn> };
  let useCase: ListCityCurationEstablishmentsUseCase;

  beforeEach(() => {
    cityScopePort = new InMemoryCityScopePort();
    curationRepository = {
      listForCuration: vi.fn(),
    };

    useCase = new ListCityCurationEstablishmentsUseCase(
      cityScopePort as unknown as CityScopePort,
      curationRepository as unknown as CurationRepository,
    );
  });

  it('filters establishments by authorized cityId', async () => {
    cityScopePort.authorize(actor, [cityId]);
    curationRepository.listForCuration.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });

    const result = await useCase.execute({
      cityId,
      actor,
      page: 1,
      limit: 20,
    });

    expect(result.success).toBe(true);
    expect(curationRepository.listForCuration).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
      search: undefined,
      cityId,
      priority: undefined,
    });
  });

  it('rejects unauthorized cityId', async () => {
    cityScopePort.authorize(actor, [cityId]);

    const result = await useCase.execute({
      cityId: 'city-b',
      actor,
      page: 1,
      limit: 20,
    });

    expect(result).toEqual({
      success: false,
      reason: DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
    });
    expect(curationRepository.listForCuration).not.toHaveBeenCalled();
  });
});
