import { redirect } from 'next/navigation';

import { getFranchiseeMe } from '~/actions/franchisees.actions';
import { resolveActiveCityScope } from '~/features/taxonomy-city/resolve-city-scope';
import { CITY_SEARCH_PARAM } from '~/features/taxonomy-city/taxonomy-city.types';

import { WEEK_SEARCH_PARAM } from './cinema-agenda.types';
import { parseWeekStartFromSearchParam } from './cinema-week.util';

export type CinemaAgendaPageContext = {
  cityId: string;
  cityLabel: string;
  invalidCityFallback: boolean;
  cities: Awaited<ReturnType<typeof getFranchiseeMe>>['cities'];
  weekStart: string;
};

export async function loadCinemaAgendaPageContext(
  requestedCityId: string | undefined,
  requestedWeekStart: string | undefined,
): Promise<CinemaAgendaPageContext> {
  const profile = await getFranchiseeMe();
  const scope = resolveActiveCityScope(requestedCityId, profile.cities);

  if (!scope) {
    redirect('/dashboard');
  }

  return {
    cityId: scope.cityId,
    cityLabel: `${scope.city.name} — ${scope.city.stateCode}`,
    invalidCityFallback: scope.invalidCityFallback,
    cities: profile.cities,
    weekStart: parseWeekStartFromSearchParam(requestedWeekStart),
  };
}

export function readCitySearchParam(
  params: Record<string, string | undefined>,
): string | undefined {
  return params[CITY_SEARCH_PARAM]?.trim() || undefined;
}

export function readWeekSearchParam(
  params: Record<string, string | undefined>,
): string | undefined {
  return params[WEEK_SEARCH_PARAM]?.trim() || undefined;
}

export function buildCinemaAgendaQueryString(
  cityId: string,
  weekStart?: string,
): string {
  const searchParams = new URLSearchParams();
  searchParams.set(CITY_SEARCH_PARAM, cityId);
  if (weekStart) {
    searchParams.set(WEEK_SEARCH_PARAM, weekStart);
  }
  return searchParams.toString();
}
