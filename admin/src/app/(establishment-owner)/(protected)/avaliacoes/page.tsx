import { prefetchReviewsPage } from '~/actions/reviews.actions';
import { ReviewsView } from '~/components/features/reviews/ReviewsView';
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

export default async function AvaliacoesPage() {
  const [pageData, city] = await Promise.all([
    prefetchReviewsPage(),
    resolveCityContext(),
  ]);

  return (
    <ReviewsView
      {...pageData}
      cityName={city.cityName}
      stateCode={city.stateCode}
    />
  );
}
