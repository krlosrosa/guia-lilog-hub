import {
  CITY_CONTEXT_REQUIRED_REASON,
  CITY_INACTIVE_REASON,
} from '~/common/city-context/city-context-reason-codes';
import {
  parseCityContextHeader,
  resolveCityContext,
} from '~/common/city-context/parse-city-context';
import { CITY_NOT_FOUND_REASON } from '~/modules/cities/domain/city-reason-codes';
import { CityRepository } from '~/modules/cities/domain/city-repository.port';
import { City } from '~/modules/cities/domain/city.entity';

describe('parseCityContext', () => {
  const cityId = '22222222-2222-4222-8222-222222222222';

  describe('parseCityContextHeader', () => {
    it('parses valid UUID header', () => {
      expect(parseCityContextHeader(cityId)).toEqual({
        success: true,
        cityId,
      });
    });

    it('returns CITY_CONTEXT_REQUIRED for missing header', () => {
      expect(parseCityContextHeader(undefined)).toEqual({
        success: false,
        reason: CITY_CONTEXT_REQUIRED_REASON,
      });
    });

    it('returns CITY_CONTEXT_REQUIRED for invalid UUID', () => {
      expect(parseCityContextHeader('not-a-uuid')).toEqual({
        success: false,
        reason: CITY_CONTEXT_REQUIRED_REASON,
      });
    });
  });

  describe('resolveCityContext', () => {
    let findById: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      findById = vi.fn();
    });

    it('resolves active city from header', async () => {
      findById.mockResolvedValue(
        new City({
          id: cityId,
          name: 'Bauru',
          stateCode: 'SP',
          slug: 'bauru-sp',
        }),
      );

      const result = await resolveCityContext(
        { findById } as unknown as CityRepository,
        cityId,
      );

      expect(result).toEqual({ success: true, cityId });
    });

    it('returns CITY_NOT_FOUND when city is missing', async () => {
      findById.mockResolvedValue(null);

      const result = await resolveCityContext(
        { findById } as unknown as CityRepository,
        cityId,
      );

      expect(result).toEqual({
        success: false,
        reason: CITY_NOT_FOUND_REASON,
      });
    });

    it('returns CITY_INACTIVE when city is inactive', async () => {
      const inactiveCity = City.createNew({
        name: 'Bauru',
        stateCode: 'SP',
        slug: 'bauru-sp',
      });
      inactiveCity.setActive(false);
      findById.mockResolvedValue(inactiveCity);

      const result = await resolveCityContext(
        { findById } as unknown as CityRepository,
        inactiveCity.id,
      );

      expect(result).toEqual({
        success: false,
        reason: CITY_INACTIVE_REASON,
      });
    });
  });
});
