import { Suspense } from 'react';

import { listActiveCityCategoriesForSelect } from '~/actions/taxonomy-city/categories.actions';
import { listCityAttributes } from '~/actions/taxonomy-city/attributes.actions';
import { listCitySynonyms } from '~/actions/taxonomy-city/synonyms.actions';
import { CityTaxonomySynonymsView } from '~/features/taxonomy-city/components/city-taxonomy-synonyms-view';
import { FranchiseeTaxonomyShell } from '~/features/taxonomy-city/components/franchisee-taxonomy-shell';
import {
  loadCityTaxonomyPageContext,
  readCitySearchParam,
} from '~/features/taxonomy-city/load-city-taxonomy-context';

type SinonimosPageProps = {
  searchParams: Promise<{
    cidade?: string;
    page?: string;
    search?: string;
    kind?: string;
  }>;
};

export default async function SinonimosCidadePage({
  searchParams,
}: SinonimosPageProps) {
  const params = await searchParams;
  const context = await loadCityTaxonomyPageContext(readCitySearchParam(params));
  const page = Number(params.page ?? '1') || 1;
  const search = params.search?.trim();
  const kind =
    params.kind === 'CATEGORY' || params.kind === 'ATTRIBUTE'
      ? params.kind
      : undefined;

  const [result, categories, attributes] = await Promise.all([
    listCitySynonyms({
      cityId: context.cityId,
      page,
      limit: 20,
      search: search || undefined,
      kind,
    }),
    listActiveCityCategoriesForSelect(context.cityId),
    listCityAttributes({
      cityId: context.cityId,
      page: 1,
      limit: 100,
      isActive: true,
    }),
  ]);

  return (
    <FranchiseeTaxonomyShell
      cities={context.cities}
      activeCityId={context.cityId}
      invalidCityFallback={context.invalidCityFallback}
    >
      <Suspense fallback={null}>
        <CityTaxonomySynonymsView
          cityId={context.cityId}
          synonyms={result.data}
          categories={categories}
          attributes={attributes.data}
          page={result.meta.page}
          limit={result.meta.limit}
          total={result.meta.total}
          totalPages={result.meta.totalPages}
          search={search}
          kind={params.kind}
        />
      </Suspense>
    </FranchiseeTaxonomyShell>
  );
}
