import { EstablishmentEmptyState } from '~/features/establishment-owner/establishment-empty-state';
import { assertOwnerJourneyAccess } from '~/features/establishment-owner/owner-journey-guard.server';
import {
  fetchPublicCities,
  getResolvedCityContextId,
} from '~/lib/city-context';

async function resolveCityName(): Promise<string> {
  const cityId = await getResolvedCityContextId();
  if (!cityId) {
    return 'sua cidade';
  }

  const cities = await fetchPublicCities();
  const city = cities.find((item) => item.id === cityId);
  return city?.name ?? 'sua cidade';
}

export default async function OnboardingPage() {
  await assertOwnerJourneyAccess('/onboarding');

  const cityName = await resolveCityName();

  return <EstablishmentEmptyState cityName={cityName} className="py-4" />;
}
