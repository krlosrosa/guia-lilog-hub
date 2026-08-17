import { Test } from '@nestjs/testing';

import { FindCityByHostnameUseCase } from '~/modules/cities/application/find-city-by-hostname.use-case';
import { CITY_NOT_FOUND_REASON } from '~/modules/cities/domain/city-reason-codes';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import { City } from '~/modules/cities/domain/city.entity';

describe('FindCityByHostnameUseCase', () => {
  let useCase: FindCityByHostnameUseCase;
  let findByHostname: ReturnType<typeof vi.fn>;
  let findActiveBySlug: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    findByHostname = vi.fn();
    findActiveBySlug = vi.fn();

    const moduleRef = await Test.createTestingModule({
      providers: [
        FindCityByHostnameUseCase,
        {
          provide: CityRepository,
          useValue: { findByHostname, findActiveBySlug },
        },
      ],
    }).compile();

    useCase = moduleRef.get(FindCityByHostnameUseCase);
  });

  it('returns public DTO when active city matches hostname', async () => {
    const city = City.createNew({
      name: 'Bauru',
      stateCode: 'SP',
      slug: 'bauru-sp',
      hostname: 'bauru.guia.local',
    });
    findByHostname.mockResolvedValue(city);

    const result = await useCase.execute({
      hostname: 'BAURU.GUIA.LOCAL',
    });

    expect(findByHostname).toHaveBeenCalledWith('bauru.guia.local');
    expect(findActiveBySlug).not.toHaveBeenCalled();
    expect(result).toEqual({
      success: true,
      city: {
        id: city.id,
        name: 'Bauru',
        stateCode: 'SP',
        slug: 'bauru-sp',
        hostname: 'bauru.guia.local',
      },
    });
  });

  it('returns CITY_NOT_FOUND when hostname is unknown', async () => {
    findByHostname.mockResolvedValue(null);
    findActiveBySlug.mockResolvedValue(null);

    const result = await useCase.execute({
      hostname: 'unknown.guia.local',
    });

    expect(result).toEqual({ success: false, reason: CITY_NOT_FOUND_REASON });
  });

  it('falls back to slug lookup for {slug}.localhost in non-prod', async () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'dev';

    const city = City.createNew({
      name: 'Huga',
      stateCode: 'SP',
      slug: 'huga',
      hostname: 'huga.com.br',
    });
    findByHostname.mockResolvedValue(null);
    findActiveBySlug.mockResolvedValue(city);

    const result = await useCase.execute({
      hostname: 'huga.localhost',
    });

    expect(findByHostname).toHaveBeenCalledWith('huga.localhost');
    expect(findActiveBySlug).toHaveBeenCalledWith('huga');
    expect(result).toEqual({
      success: true,
      city: {
        id: city.id,
        name: 'Huga',
        stateCode: 'SP',
        slug: 'huga',
        hostname: 'huga.com.br',
      },
    });

    process.env.NODE_ENV = previous;
  });

  it('does not use slug fallback in production', async () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'prod';

    findByHostname.mockResolvedValue(null);

    const result = await useCase.execute({
      hostname: 'huga.localhost',
    });

    expect(findActiveBySlug).not.toHaveBeenCalled();
    expect(result).toEqual({ success: false, reason: CITY_NOT_FOUND_REASON });

    process.env.NODE_ENV = previous;
  });

  it('returns CITY_NOT_FOUND when city is inactive', async () => {
    findByHostname.mockResolvedValue(null);

    const result = await useCase.execute({
      hostname: 'inactive.guia.local',
    });

    expect(result).toEqual({ success: false, reason: CITY_NOT_FOUND_REASON });
    expect(findByHostname).toHaveBeenCalledWith('inactive.guia.local');
  });
});
