import {
  BadRequestException,
  ExecutionContext,
  NotFoundException,
} from '@nestjs/common';

import {
  CITY_CONTEXT_REQUIRED_REASON,
  CITY_INACTIVE_REASON,
} from '~/common/city-context/city-context-reason-codes';
import { CITY_NOT_FOUND_REASON } from '~/modules/cities/domain/city-reason-codes';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import { City } from '~/modules/cities/domain/city.entity';
import {
  CITY_CONTEXT_REQUEST_KEY,
  CityContextGuard,
} from '~/modules/establishments/infra/city-context.guard';

describe('CityContextGuard', () => {
  const cityId = '22222222-2222-4222-8222-222222222222';

  let guard: CityContextGuard;
  let findById: ReturnType<typeof vi.fn>;

  const createContext = (headers: Record<string, string | undefined>) => {
    const request: Record<string, unknown> = { headers };

    return {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as ExecutionContext;
  };

  beforeEach(() => {
    findById = vi.fn();
    guard = new CityContextGuard({
      findById,
    } as unknown as CityRepository);
  });

  it('attaches cityId to request when header is valid and city is active', async () => {
    findById.mockResolvedValue(
      new City({
        id: cityId,
        name: 'Bauru',
        stateCode: 'SP',
        slug: 'bauru-sp',
      }),
    );

    const context = createContext({ 'x-city-context': cityId });
    const request = context.switchToHttp().getRequest<Record<string, string>>();

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request[CITY_CONTEXT_REQUEST_KEY]).toBe(cityId);
  });

  it('throws BadRequestException when header is missing', async () => {
    const context = createContext({});

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      BadRequestException,
    );

    await expect(guard.canActivate(context)).rejects.toMatchObject({
      response: { reason: CITY_CONTEXT_REQUIRED_REASON },
    });
  });

  it('throws NotFoundException when city does not exist', async () => {
    findById.mockResolvedValue(null);

    const context = createContext({ 'x-city-context': cityId });

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      NotFoundException,
    );

    await expect(guard.canActivate(context)).rejects.toMatchObject({
      response: { reason: CITY_NOT_FOUND_REASON },
    });
  });

  it('throws BadRequestException when city is inactive', async () => {
    const inactiveCity = City.createNew({
      name: 'Bauru',
      stateCode: 'SP',
      slug: 'bauru-sp',
    });
    inactiveCity.setActive(false);
    findById.mockResolvedValue(inactiveCity);

    const context = createContext({ 'x-city-context': inactiveCity.id });

    await expect(guard.canActivate(context)).rejects.toMatchObject({
      response: { reason: CITY_INACTIVE_REASON },
    });
  });
});
