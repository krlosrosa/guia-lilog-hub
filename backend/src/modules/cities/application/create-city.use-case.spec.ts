import { Test } from '@nestjs/testing';

import {
  CreateCityUseCase,
  type CreateCityInput,
} from '~/modules/cities/application/create-city.use-case';
import {
  CITY_DUPLICATE_REASON,
  CITY_HOSTNAME_DUPLICATE_REASON,
  CITY_SLUG_DUPLICATE_REASON,
} from '~/modules/cities/domain/city-reason-codes';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import { City } from '~/modules/cities/domain/city.entity';

describe('CreateCityUseCase', () => {
  const input: CreateCityInput = {
    name: 'São Paulo',
    stateCode: 'SP',
    slug: 'sao-paulo-sp',
    hostname: 'sp.guia.com.br',
  };

  let useCase: CreateCityUseCase;
  let existsByNameAndState: ReturnType<typeof vi.fn>;
  let existsBySlug: ReturnType<typeof vi.fn>;
  let existsByHostname: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    existsByNameAndState = vi.fn();
    existsBySlug = vi.fn();
    existsByHostname = vi.fn();
    save = vi.fn(async (city: City) => city);

    const moduleRef = await Test.createTestingModule({
      providers: [
        CreateCityUseCase,
        {
          provide: CityRepository,
          useValue: {
            existsByNameAndState,
            existsBySlug,
            existsByHostname,
            save,
          },
        },
      ],
    }).compile();

    useCase = moduleRef.get(CreateCityUseCase);
  });

  it('persists a new city when name+UF, slug and hostname are unique', async () => {
    existsByNameAndState.mockResolvedValue(false);
    existsBySlug.mockResolvedValue(false);
    existsByHostname.mockResolvedValue(false);

    const result = await useCase.execute(input);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.city.name).toBe('São Paulo');
      expect(result.city.stateCode).toBe('SP');
      expect(result.city.slug).toBe('sao-paulo-sp');
      expect(result.city.hostname).toBe('sp.guia.com.br');
      expect(result.city.isActive).toBe(true);
    }
    expect(existsByNameAndState).toHaveBeenCalledWith('São Paulo', 'SP');
    expect(existsBySlug).toHaveBeenCalledWith('sao-paulo-sp');
    expect(existsByHostname).toHaveBeenCalledWith('sp.guia.com.br');
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('returns CITY_DUPLICATE when name+UF already exists', async () => {
    existsByNameAndState.mockResolvedValue(true);

    const result = await useCase.execute(input);

    expect(result).toEqual({ success: false, reason: CITY_DUPLICATE_REASON });
    expect(save).not.toHaveBeenCalled();
  });

  it('returns CITY_SLUG_DUPLICATE when slug already exists', async () => {
    existsByNameAndState.mockResolvedValue(false);
    existsBySlug.mockResolvedValue(true);

    const result = await useCase.execute(input);

    expect(result).toEqual({
      success: false,
      reason: CITY_SLUG_DUPLICATE_REASON,
    });
    expect(save).not.toHaveBeenCalled();
  });

  it('returns CITY_HOSTNAME_DUPLICATE when hostname already exists', async () => {
    existsByNameAndState.mockResolvedValue(false);
    existsBySlug.mockResolvedValue(false);
    existsByHostname.mockResolvedValue(true);

    const result = await useCase.execute(input);

    expect(result).toEqual({
      success: false,
      reason: CITY_HOSTNAME_DUPLICATE_REASON,
    });
    expect(save).not.toHaveBeenCalled();
  });

  it('skips hostname uniqueness check when hostname is omitted', async () => {
    existsByNameAndState.mockResolvedValue(false);
    existsBySlug.mockResolvedValue(false);

    const result = await useCase.execute({
      name: 'São Paulo',
      stateCode: 'SP',
      slug: 'sao-paulo-sp',
    });

    expect(result.success).toBe(true);
    expect(existsByHostname).not.toHaveBeenCalled();
  });
});
