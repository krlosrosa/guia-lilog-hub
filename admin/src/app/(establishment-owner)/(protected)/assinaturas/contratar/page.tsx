import { notFound, redirect } from 'next/navigation';

import { prefetchCheckoutPage } from '~/actions/checkout.actions';
import { OwnerCheckoutView } from '~/components/features/billing/OwnerCheckoutView';
import {
  fetchPublicCities,
  getResolvedCityContextId,
} from '~/lib/city-context';

type ContratarPageProps = {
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

export default async function ContratarAssinaturaPage({
  searchParams,
}: ContratarPageProps) {
  const params = await searchParams;
  const establishmentId = params.establishmentId;

  if (!establishmentId) {
    redirect('/assinaturas');
  }

  const city = await resolveCityContext();
  const data = await prefetchCheckoutPage(establishmentId, city);

  if (!data) {
    notFound();
  }

  return <OwnerCheckoutView data={data} />;
}
