import type { FranchiseeCityDto } from '~/features/franchisees/franchisee.types';

export type ResolvedCityScope = {
  cityId: string;
  city: FranchiseeCityDto;
  invalidCityFallback: boolean;
};

export function resolveActiveCityScope(
  requestedCityId: string | undefined,
  cities: FranchiseeCityDto[],
): ResolvedCityScope | null {
  const pool = cities.filter((city) => city.isActive);
  const effectivePool = pool.length > 0 ? pool : cities;

  if (effectivePool.length === 0) {
    return null;
  }

  const matched = requestedCityId
    ? effectivePool.find((city) => city.cityId === requestedCityId)
    : undefined;

  if (matched) {
    return {
      cityId: matched.cityId,
      city: matched,
      invalidCityFallback: false,
    };
  }

  const fallback = effectivePool[0];
  return {
    cityId: fallback.cityId,
    city: fallback,
    invalidCityFallback: Boolean(requestedCityId),
  };
}

export function buildCityQueryString(
  cityId: string,
  extra?: Record<string, string | undefined>,
): string {
  const params = new URLSearchParams();
  params.set('cidade', cityId);
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      if (value) {
        params.set(key, value);
      }
    }
  }
  return params.toString();
}
