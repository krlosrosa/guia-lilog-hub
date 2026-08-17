import { Suspense } from 'react';

import {
  getCityCurationStats,
  listCityCurationEstablishments,
} from '~/actions/taxonomy-city/curation.actions';
import { CityTaxonomyCurationView } from '~/features/taxonomy-city/components/city-taxonomy-curation-view';
import { FranchiseeTaxonomyShell } from '~/features/taxonomy-city/components/franchisee-taxonomy-shell';
import {
  loadCityTaxonomyPageContext,
  readCitySearchParam,
} from '~/features/taxonomy-city/load-city-taxonomy-context';
import type { CurationPriority } from '~/features/taxonomy/taxonomy.types';

type CuradoriaPageProps = {
  searchParams: Promise<{
    cidade?: string;
    page?: string;
    search?: string;
    priority?: string;
  }>;
};

export default async function CuradoriaCidadePage({
  searchParams,
}: CuradoriaPageProps) {
  const params = await searchParams;
  const context = await loadCityTaxonomyPageContext(readCitySearchParam(params));
  const page = Number(params.page ?? '1') || 1;
  const search = params.search?.trim();
  const priority = params.priority as CurationPriority | undefined;

  const [result, stats] = await Promise.all([
    listCityCurationEstablishments({
      cityId: context.cityId,
      page,
      limit: 20,
      search: search || undefined,
      priority,
    }),
    getCityCurationStats(context.cityId),
  ]);

  return (
    <FranchiseeTaxonomyShell
      cities={context.cities}
      activeCityId={context.cityId}
      invalidCityFallback={context.invalidCityFallback}
    >
      <Suspense fallback={null}>
        <CityTaxonomyCurationView
          cityId={context.cityId}
          items={result.data}
          stats={stats}
          page={result.meta.page}
          limit={result.meta.limit}
          total={result.meta.total}
          totalPages={result.meta.totalPages}
          search={search}
          priority={params.priority}
        />
      </Suspense>
    </FranchiseeTaxonomyShell>
  );
}
