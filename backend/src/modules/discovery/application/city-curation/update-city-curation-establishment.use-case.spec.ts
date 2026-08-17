import { UpdateCityCurationEstablishmentUseCase } from '~/modules/discovery/application/city-curation/update-city-curation-establishment.use-case';
import type { CityScopePort } from '~/modules/discovery/domain/city-scope.port';
import type { CurationRepository } from '~/modules/discovery/domain/curation-repository.port';
import {
  DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
  DISCOVERY_CURATION_NOT_FOUND_REASON,
} from '~/modules/discovery/domain/discovery-reason-codes';
import { InMemoryCityScopePort } from '~/testing/fakes/in-memory-city-scope.port';

describe('UpdateCityCurationEstablishmentUseCase', () => {
  const actor = { userId: 'user-1', role: 'FRANCHISEE' as const };
  const cityA = 'city-a';
  const cityB = 'city-b';
  const establishmentId = 'est-1';

  let cityScopePort: InMemoryCityScopePort;
  let curationRepository: {
    findCurationDetail: ReturnType<typeof vi.fn>;
    saveHumanCorrection: ReturnType<typeof vi.fn>;
    markStaleByEstablishmentIds: ReturnType<typeof vi.fn>;
  };
  let useCase: UpdateCityCurationEstablishmentUseCase;

  beforeEach(() => {
    cityScopePort = new InMemoryCityScopePort();
    curationRepository = {
      findCurationDetail: vi.fn(),
      saveHumanCorrection: vi.fn(),
      markStaleByEstablishmentIds: vi.fn(),
    };

    useCase = new UpdateCityCurationEstablishmentUseCase(
      cityScopePort as unknown as CityScopePort,
      curationRepository as unknown as CurationRepository,
    );
  });

  it('persists OWNER correction and marks only the establishment stale', async () => {
    cityScopePort.authorize(actor, [cityA]);
    curationRepository.findCurationDetail.mockResolvedValue({
      establishmentId,
      cityId: cityA,
      name: 'Barbearia',
      slug: 'barbearia',
      cityName: 'Campinas',
      categoryId: null,
      categoryName: null,
      profile: null,
      attributes: [],
      indexStatus: 'INDEXED',
    });
    curationRepository.markStaleByEstablishmentIds.mockResolvedValue(1);

    const result = await useCase.execute({
      cityId: cityA,
      establishmentId,
      actor,
      categoryId: 'cat-1',
      services: ['Corte premium'],
      specialties: ['Barba'],
      attributeIds: ['attr-1'],
    });

    expect(result).toEqual({ success: true, staleCount: 1 });
    expect(curationRepository.saveHumanCorrection).toHaveBeenCalledWith({
      establishmentId,
      categoryId: 'cat-1',
      services: ['Corte premium'],
      specialties: ['Barba'],
      attributeIds: ['attr-1'],
    });
    expect(curationRepository.markStaleByEstablishmentIds).toHaveBeenCalledWith([
      establishmentId,
    ]);
  });

  it('rejects update when establishment belongs to another city', async () => {
    cityScopePort.authorize(actor, [cityA, cityB]);
    curationRepository.findCurationDetail.mockResolvedValue({
      establishmentId,
      cityId: cityB,
      name: 'Restaurante',
      slug: 'restaurante',
      cityName: 'São Paulo',
      categoryId: null,
      categoryName: null,
      profile: null,
      attributes: [],
      indexStatus: null,
    });

    const result = await useCase.execute({
      cityId: cityA,
      establishmentId,
      actor,
      services: [],
      specialties: [],
      attributeIds: [],
    });

    expect(result).toEqual({
      success: false,
      reason: DISCOVERY_CITY_SCOPE_FORBIDDEN_REASON,
    });
    expect(curationRepository.saveHumanCorrection).not.toHaveBeenCalled();
    expect(curationRepository.markStaleByEstablishmentIds).not.toHaveBeenCalled();
  });

  it('returns not found when establishment does not exist', async () => {
    cityScopePort.authorize(actor, [cityA]);
    curationRepository.findCurationDetail.mockResolvedValue(null);

    const result = await useCase.execute({
      cityId: cityA,
      establishmentId,
      actor,
      services: [],
      specialties: [],
      attributeIds: [],
    });

    expect(result).toEqual({
      success: false,
      reason: DISCOVERY_CURATION_NOT_FOUND_REASON,
    });
  });
});
