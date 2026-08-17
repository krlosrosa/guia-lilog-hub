import { redirect } from 'next/navigation';

import { getFranchiseeMe } from '~/actions/franchisees.actions';
import { resolveActiveCityScope } from '~/features/taxonomy-city/resolve-city-scope';
import { CITY_SEARCH_PARAM } from '~/features/taxonomy-city/taxonomy-city.types';

export type CityTaxonomyPageContext = {
  cityId: string;
  cityLabel: string;
  cityStateCode: string;
  invalidCityFallback: boolean;
  cities: Awaited<ReturnType<typeof getFranchiseeMe>>['cities'];
};

export async function loadCityTaxonomyPageContext(
  requestedCityId: string | undefined,
): Promise<CityTaxonomyPageContext> {
  const profile = await getFranchiseeMe();
  const scope = resolveActiveCityScope(requestedCityId, profile.cities);

  if (!scope) {
    redirect('/dashboard');
  }

  const cityLabel = `${scope.city.name} — ${scope.city.stateCode}`;

  return {
    cityId: scope.cityId,
    cityLabel,
    cityStateCode: scope.city.stateCode,
    invalidCityFallback: scope.invalidCityFallback,
    cities: profile.cities,
  };
}

export function readCitySearchParam(
  params: Record<string, string | undefined>,
): string | undefined {
  return params[CITY_SEARCH_PARAM]?.trim() || undefined;
}
