import { Test } from '@nestjs/testing';

import { ListCitiesUseCase } from '~/modules/cities/application/list-cities.use-case';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import { City } from '~/modules/cities/domain/city.entity';

describe('ListCitiesUseCase', () => {
  let useCase: ListCitiesUseCase;
  let list: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    list = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        ListCitiesUseCase,
        {
          provide: CityRepository,
          useValue: { list },
        },
      ],
    }).compile();

    useCase = moduleRef.get(ListCitiesUseCase);
  });

  it('applies default pagination and maps entities to DTOs', async () => {
    const city = City.createNew({
      name: 'Belo Horizonte',
      stateCode: 'MG',
      slug: 'belo-horizonte-mg',
    });
    list.mockResolvedValue({ items: [city], total: 1 });

    const result = await useCase.execute({});

    expect(list).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
      search: undefined,
      stateCode: undefined,
      isActive: undefined,
    });
    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.name).toBe('Belo Horizonte');
    expect(result.meta).toEqual({
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    });
  });

  it('caps limit at 100 and forwards filters', async () => {
    list.mockResolvedValue({ items: [], total: 0 });

    await useCase.execute({
      page: 2,
      limit: 500,
      search: 'porto',
      stateCode: 'RS',
      isActive: true,
    });

    expect(list).toHaveBeenCalledWith({
      page: 2,
      limit: 100,
      search: 'porto',
      stateCode: 'RS',
      isActive: true,
    });
  });
});
