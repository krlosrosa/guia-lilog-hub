import { Suspense } from 'react';

import {
  getCityCurationPendingCount,
  getCityTaxonomyOverview,
} from '~/actions/taxonomy-city/overview.actions';
import { CityTaxonomyOverviewCards } from '~/features/taxonomy-city/components/city-taxonomy-overview-cards';
import { FranchiseeTaxonomyShell } from '~/features/taxonomy-city/components/franchisee-taxonomy-shell';
import {
  loadCityTaxonomyPageContext,
  readCitySearchParam,
} from '~/features/taxonomy-city/load-city-taxonomy-context';

type TaxonomiaCidadePageProps = {
  searchParams: Promise<Record<string, string | undefined>>;
};

export default async function TaxonomiaCidadePage({
  searchParams,
}: TaxonomiaCidadePageProps) {
  const params = await searchParams;
  const context = await loadCityTaxonomyPageContext(readCitySearchParam(params));

  const [overview, curationPendingCount] = await Promise.all([
    getCityTaxonomyOverview(context.cityId),
    getCityCurationPendingCount(context.cityId),
  ]);

  return (
    <FranchiseeTaxonomyShell
      cities={context.cities}
      activeCityId={context.cityId}
      invalidCityFallback={context.invalidCityFallback}
    >
      <Suspense fallback={null}>
        <div className="admin-page-enter space-y-6">
          <CityTaxonomyOverviewCards
            cityId={context.cityId}
            metrics={overview}
            curationPendingCount={curationPendingCount}
          />
        </div>
      </Suspense>
    </FranchiseeTaxonomyShell>
  );
}
