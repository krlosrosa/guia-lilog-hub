import { prefetchInvoicesHistoryPage } from '~/actions/owner-billing.actions';
import { InvoicesHistoryView } from '~/components/features/billing/InvoicesHistoryView';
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

export default async function FaturasPage() {
  const [pageData, city] = await Promise.all([
    prefetchInvoicesHistoryPage(),
    resolveCityContext(),
  ]);

  return (
    <InvoicesHistoryView
      {...pageData}
      cityName={city.cityName}
      stateCode={city.stateCode}
    />
  );
}
