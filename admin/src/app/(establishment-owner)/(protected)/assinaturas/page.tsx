import { prefetchOwnerSubscriptions } from '~/actions/owner-billing.actions';
import { OwnerSubscriptionsView } from '~/components/features/billing/OwnerSubscriptionsView';
import {
  fetchPublicCities,
  getResolvedCityContextId,
} from '~/lib/city-context';

async function resolveCityContext(): Promise<{
  cityName: string;
  stateCode: string;
}> {
  const cityId = await getResolvedCityContextId();
  if (!cityId) {
    return { cityName: 'sua cidade', stateCode: '' };
  }

  const cities = await fetchPublicCities();
  const city = cities.find((item) => item.id === cityId);
  if (!city) {
    return { cityName: 'sua cidade', stateCode: '' };
  }

  return { cityName: city.name, stateCode: city.stateCode };
}

export default async function AssinaturasPage() {
  const [cards, city] = await Promise.all([
    prefetchOwnerSubscriptions(),
    resolveCityContext(),
  ]);

  return (
    <OwnerSubscriptionsView
      cards={cards}
      cityName={city.cityName}
      stateCode={city.stateCode}
    />
  );
}
