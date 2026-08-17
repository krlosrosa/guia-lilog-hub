import { listEstablishments } from '~/actions/establishments.actions';
import { getEstablishmentOwnerMe } from '~/actions/establishment-owner.actions';
import { OwnerDashboard } from '~/features/establishment-owner/owner-dashboard';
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

export default async function EstabelecimentosPage() {
  const [profile, result, city] = await Promise.all([
    getEstablishmentOwnerMe(),
    listEstablishments({ page: 1, limit: 100 }),
    resolveCityContext(),
  ]);

  return (
    <OwnerDashboard
      profile={profile}
      establishments={result.data}
      cityName={city.cityName}
      stateCode={city.stateCode}
    />
  );
}
