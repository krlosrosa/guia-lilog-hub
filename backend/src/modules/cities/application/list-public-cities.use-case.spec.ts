import { Test } from '@nestjs/testing';

import { ListPublicCitiesUseCase } from '~/modules/cities/application/list-public-cities.use-case';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import { City } from '~/modules/cities/domain/city.entity';

describe('ListPublicCitiesUseCase', () => {
  let useCase: ListPublicCitiesUseCase;
  let listActivePublic: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    listActivePublic = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        ListPublicCitiesUseCase,
        {
          provide: CityRepository,
          useValue: { listActivePublic },
        },
      ],
    }).compile();

    useCase = moduleRef.get(ListPublicCitiesUseCase);
  });

  it('maps active cities to minimal public DTOs', async () => {
    const bauru = City.createNew({
      name: 'Bauru',
      stateCode: 'SP',
      slug: 'bauru-sp',
      hostname: 'bauru.guia.local',
    });
    const campinas = City.createNew({
      name: 'Campinas',
      stateCode: 'SP',
      slug: 'campinas-sp',
      hostname: 'campinas.guia.local',
    });
    listActivePublic.mockResolvedValue([bauru, campinas]);

    const result = await useCase.execute();

    expect(listActivePublic).toHaveBeenCalled();
    expect(result.data).toEqual([
      {
        id: bauru.id,
        name: 'Bauru',
        stateCode: 'SP',
        slug: 'bauru-sp',
        hostname: 'bauru.guia.local',
      },
      {
        id: campinas.id,
        name: 'Campinas',
        stateCode: 'SP',
        slug: 'campinas-sp',
        hostname: 'campinas.guia.local',
      },
    ]);
    expect(result.data[0]).not.toHaveProperty('isActive');
    expect(result.data[0]).not.toHaveProperty('country');
  });

  it('returns empty list when no active cities exist', async () => {
    listActivePublic.mockResolvedValue([]);

    const result = await useCase.execute();

    expect(result).toEqual({ data: [] });
  });
});
