import { countOwnerEstablishments } from '~/actions/establishment-owner.actions';
import { EstablishmentNameForm } from '~/features/establishment-owner/establishment-name-form';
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

export default async function NovoEstabelecimentoPage() {
  const [city, establishmentsTotal] = await Promise.all([
    resolveCityContext(),
    countOwnerEstablishments(),
  ]);

  const cancelHref =
    establishmentsTotal === 0 ? '/onboarding' : '/estabelecimentos';

  return (
    <EstablishmentNameForm
      cityName={city.cityName}
      stateCode={city.stateCode}
      cancelHref={cancelHref}
    />
  );
}
