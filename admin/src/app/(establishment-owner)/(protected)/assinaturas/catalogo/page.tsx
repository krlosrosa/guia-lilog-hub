import { prefetchAddonsCatalogPage } from '~/actions/owner-billing.actions';
import { AddonsCatalogView } from '~/components/features/billing/AddonsCatalogView';
import {
  fetchPublicCities,
  getResolvedCityContextId,
} from '~/lib/city-context';

type CatalogoPageProps = {
  searchParams: Promise<{ establishmentId?: string }>;
};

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

export default async function AddonsCatalogoPage({
  searchParams,
}: CatalogoPageProps) {
  const params = await searchParams;
  const [data, city] = await Promise.all([
    prefetchAddonsCatalogPage(params.establishmentId),
    resolveCityContext(),
  ]);

  return (
    <AddonsCatalogView
      {...data}
      cityName={city.cityName}
      stateCode={city.stateCode}
    />
  );
}
