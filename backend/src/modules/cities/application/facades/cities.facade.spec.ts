import { Test } from '@nestjs/testing';

import {
  CitiesFacadeImpl,
} from '~/modules/cities/application/facades/cities.facade';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import { City } from '~/modules/cities/domain/city.entity';

describe('CitiesFacadeImpl', () => {
  let facade: CitiesFacadeImpl;
  let findById: ReturnType<typeof vi.fn>;
  let findActiveBySlug: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    findById = vi.fn();
    findActiveBySlug = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        CitiesFacadeImpl,
        {
          provide: CityRepository,
          useValue: { findById, findActiveBySlug },
        },
      ],
    }).compile();

    facade = moduleRef.get(CitiesFacadeImpl);
  });

  it('delegates findLocationById to the repository', async () => {
    const city = new City({
      id: 'city-1',
      name: 'Ourinhos',
      stateCode: 'SP',
      slug: 'ourinhos',
      hostname: 'ourinhos.example.com',
      isActive: true,
    });

    findById.mockResolvedValue(city);

    const result = await facade.findLocationById('city-1');

    expect(findById).toHaveBeenCalledWith('city-1');
    expect(result).toEqual({
      cityId: 'city-1',
      slug: 'ourinhos',
      hostname: 'ourinhos.example.com',
    });
  });

  it('delegates findActiveBySlug to the repository', async () => {
    const city = new City({
      id: 'city-1',
      name: 'Ourinhos',
      stateCode: 'SP',
      slug: 'ourinhos',
      hostname: 'ourinhos.example.com',
      isActive: true,
    });

    findActiveBySlug.mockResolvedValue(city);

    const result = await facade.findActiveBySlug('ourinhos');

    expect(findActiveBySlug).toHaveBeenCalledWith('ourinhos');
    expect(result).toEqual({
      cityId: 'city-1',
      name: 'Ourinhos',
      slug: 'ourinhos',
      hostname: 'ourinhos.example.com',
    });
  });

  it('returns null when findActiveBySlug does not find a city', async () => {
    findActiveBySlug.mockResolvedValue(null);

    const result = await facade.findActiveBySlug('missing');

    expect(result).toBeNull();
  });
});
